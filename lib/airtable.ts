// Copies website leads and bookings into the "Wayne's Detailing CRM" Airtable base.
//   Leads table — one row per person (matched on Email). New website leads start at
//                 Stage "New"; a booking moves them to "Paint check booked" or "Booked".
//   Customers   — added on their first booking (matched on phone number).
//   Jobs table  — one row per booking (Status "Booked"), linked to its Lead and Customer.
//                 A partner code (e.g. TEN8NINE) is saved in "Referral code used" and,
//                 when it matches a Partners row's "Partner code", links the job to that partner.
//
// Does nothing unless AIRTABLE_TOKEN and AIRTABLE_BASE_ID are set, and never
// throws — a failed Airtable write must not break a lead or booking.
// Table names can be changed with AIRTABLE_LEADS_TABLE / AIRTABLE_JOBS_TABLE.

import { isWellFormedReferralCode } from "@/lib/referral-code"

type LeadSourceInput = { source?: string; medium?: string; campaign?: string } | null | undefined
type Vehicle = { make?: string; model?: string; year?: string; type?: string }

const API = "https://api.airtable.com/v0"
const PAINT_CHECK = "Free Paint Check"
const FALLBACK_SOURCE = "Website form"

function config() {
  const token = process.env.AIRTABLE_TOKEN
  const baseId = process.env.AIRTABLE_BASE_ID
  if (!token || !baseId) return null
  return {
    token,
    baseId,
    leadsTable: process.env.AIRTABLE_LEADS_TABLE || "Leads",
    jobsTable: process.env.AIRTABLE_JOBS_TABLE || process.env.AIRTABLE_BOOKINGS_TABLE || "Jobs",
    customersTable: process.env.AIRTABLE_CUSTOMERS_TABLE || "Customers",
    partnersTable: process.env.AIRTABLE_PARTNERS_TABLE || "Partners",
  }
}

/** Maps the website's tracking tag to the "Source" options used in the base. */
export function airtableSourceLabel(src: LeadSourceInput): string {
  const source = (src?.source || "").toLowerCase()
  const medium = (src?.medium || "").toLowerCase()
  if (source === "facebook" || source.includes("facebook.com") || source === "fb" || source === "m.facebook.com") {
    return medium === "group" ? "FB group" : "Facebook page"
  }
  if (source.startsWith("instagram") || source === "ig") return "Instagram"
  if (source.startsWith("tiktok")) return "TikTok"
  if (source.includes("google")) return "Google"
  if (source.startsWith("youtube")) return "YouTube"
  if (source === "qr") return "QR code"
  return FALLBACK_SOURCE
}

/** Maps the tracking tag to the Customers table's "How they found us" options. */
function howTheyFoundUs(src: LeadSourceInput): string {
  const label = airtableSourceLabel(src)
  if (label === "FB group" || label === "Facebook page") return "Facebook"
  if (label === "Instagram" || label === "TikTok" || label === "Google") return label
  return "Website"
}

function describeSource(src: LeadSourceInput) {
  if (!src?.source) return "unknown"
  return [src.source, src.medium, src.campaign].filter(Boolean).join(" / ")
}

function vehicleText(v?: Vehicle) {
  return [v?.year, v?.make, v?.model].filter(Boolean).join(" ") + (v?.type ? ` (${v.type})` : "")
}

/** Manila calendar date (YYYY-MM-DD) and time (h:mm AM) of an ISO timestamp. */
function manilaDateTime(iso?: string | null) {
  if (!iso) return { date: "", time: "" }
  const d = new Date(iso)
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(d)
  const time = d.toLocaleTimeString("en-US", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit" })
  return { date, time }
}

async function request(method: "GET" | "POST" | "PATCH" | "DELETE", path: string, body?: unknown) {
  const cfg = config()!
  const res = await fetch(`${API}/${cfg.baseId}/${path}`, {
    method,
    headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  })
  const data = await res.json().catch(() => ({}))
  return { ok: res.ok, status: res.status, data }
}

/**
 * Creates or updates one record. If Airtable rejects a select value it doesn't
 * know (e.g. a brand-new Source), retries with the safe fallback values.
 */
async function writeRecord(
  table: string,
  recordId: string | null,
  fields: Record<string, unknown>,
  fallbacks: Record<string, unknown>[],
) {
  const path = recordId ? `${encodeURIComponent(table)}/${recordId}` : encodeURIComponent(table)
  const method = recordId ? "PATCH" : "POST"
  let res = await request(method, path, { fields, typecast: true })
  // Apply fallbacks one step at a time (undefined = drop the field) while Airtable says 422
  let current = fields
  for (const fallback of fallbacks) {
    if (res.ok || res.status !== 422) break
    current = { ...current, ...fallback }
    for (const [k, v] of Object.entries(current)) if (v === undefined) delete current[k]
    res = await request(method, path, { fields: current, typecast: true })
  }
  if (!res.ok) console.error(`✗ Airtable ${table} write failed:`, res.status, JSON.stringify(res.data))
  return res.ok ? (res.data as { id?: string }) : null
}

async function findLeadByEmail(table: string, email: string): Promise<{ id: string; fields: Record<string, unknown> } | null> {
  const safe = email.trim().toLowerCase().replace(/\\/g, "\\\\").replace(/'/g, "\\'")
  const formula = encodeURIComponent(`LOWER({Email})='${safe}'`)
  const res = await request("GET", `${encodeURIComponent(table)}?maxRecords=1&filterByFormula=${formula}`)
  if (!res.ok) {
    console.error(`✗ Airtable ${table} lookup failed:`, res.status, JSON.stringify(res.data))
    return null
  }
  return (res.data as { records?: { id: string; fields: Record<string, unknown> }[] }).records?.[0] || null
}

export type PartnerCodeCheck =
  | { status: "valid"; partnerId: string; partnerName: string }
  | { status: "invalid" }
  // Airtable isn't set up or didn't answer, so the code couldn't be checked
  | { status: "unavailable" }

/**
 * Looks up a partner / referral code in the Partners table's "Partner code"
 * column, e.g. TEN8NINE. Matching is exact: capital letters and digits only,
 * no spaces, so "ten8nine" or "TEN 8 NINE" are not found.
 */
export async function checkPartnerCode(code: string): Promise<PartnerCodeCheck> {
  const cfg = config()
  if (!code || !isWellFormedReferralCode(code)) return { status: "invalid" }
  if (!cfg) return { status: "unavailable" }
  try {
    // The code is only A-Z/0-9 here, so it's safe inside the formula
    const formula = encodeURIComponent(`TRIM({Partner code}&'')='${code}'`)
    const res = await request("GET", `${encodeURIComponent(cfg.partnersTable)}?maxRecords=10&filterByFormula=${formula}`)
    if (!res.ok) {
      console.error(`✗ Airtable ${cfg.partnersTable} lookup failed:`, res.status, JSON.stringify(res.data))
      return { status: "unavailable" }
    }
    // Airtable's "=" may ignore upper/lower case, so confirm the exact match here
    const record = (res.data as { records?: { id: string; fields: Record<string, unknown> }[] }).records?.find(
      (r) => typeof r.fields["Partner code"] === "string" && (r.fields["Partner code"] as string).trim() === code,
    )
    if (!record) return { status: "invalid" }
    const name = typeof record.fields.Partner === "string" ? record.fields.Partner.trim() : ""
    return { status: "valid", partnerId: record.id, partnerName: name }
  } catch (err) {
    console.error("✗ Airtable partner lookup failed:", err)
    return { status: "unavailable" }
  }
}

/** Finds the Partners row whose "Partner code" matches exactly, e.g. TEN8NINE. */
async function findPartnerByCode(code: string): Promise<string | null> {
  const result = await checkPartnerCode(code)
  return result.status === "valid" ? result.partnerId : null
}

/** Finds a customer by phone (last 10 digits, so 0917… and +63917… match) or adds them. */
async function saveCustomer(input: LeadInput): Promise<string | null> {
  const cfg = config()
  if (!cfg) return null
  try {
    const digits = (input.customerPhone || "").replace(/\D/g, "").slice(-10)
    if (digits.length >= 7) {
      const formula = encodeURIComponent(`RIGHT(REGEX_REPLACE({Phone}&'','[^0-9]',''),10)='${digits}'`)
      const res = await request("GET", `${encodeURIComponent(cfg.customersTable)}?maxRecords=1&filterByFormula=${formula}`)
      const found = res.ok ? (res.data as { records?: { id: string }[] }).records?.[0] : undefined
      if (found) return found.id
      if (!res.ok) console.error(`✗ Airtable ${cfg.customersTable} lookup failed:`, res.status, JSON.stringify(res.data))
    }
    const created = await writeRecord(
      cfg.customersTable,
      null,
      {
        Name: input.customerName,
        Phone: input.customerPhone,
        "How they found us": howTheyFoundUs(input.leadSource),
        Notes: `Added automatically from a website booking. Email: ${input.customerEmail}`,
      },
      [{ "How they found us": "Website" }, { "How they found us": undefined }],
    )
    return created?.id || null
  } catch (err) {
    console.error("✗ Airtable customer sync failed:", err)
    return null
  }
}

type LeadInput = {
  customerName: string
  customerEmail: string
  customerPhone: string
  vehicle?: Vehicle
  leadSource?: LeadSourceInput
  referralCode?: string
}

/**
 * Adds the person to Leads (Stage "New"), or updates their contact details.
 * Stage and Source of an existing lead are left alone, so a returning visitor
 * doesn't undo Wayne's follow-up progress. `booking` moves the Stage forward.
 */
async function saveLead(input: LeadInput, booking?: { stage: string; paintCheckDate?: string }): Promise<string | null> {
  const cfg = config()
  if (!cfg || !input.customerEmail) return null
  try {
    const existing = await findLeadByEmail(cfg.leadsTable, input.customerEmail)
    const fields: Record<string, unknown> = {
      Name: input.customerName,
      Phone: input.customerPhone,
    }
    const vehicle = vehicleText(input.vehicle)
    if (vehicle) fields.Vehicle = vehicle
    if (booking) fields.Stage = booking.stage
    if (booking?.paintCheckDate) fields["Paint check date"] = booking.paintCheckDate
    if (input.referralCode) fields["Referral code"] = input.referralCode

    if (existing) {
      if (!existing.fields.Source && input.leadSource?.source) fields.Source = airtableSourceLabel(input.leadSource)
      await writeRecord(cfg.leadsTable, existing.id, fields, [
        ...(fields.Source ? [{ Source: FALLBACK_SOURCE }] : []),
        { "Referral code": undefined },
      ])
      return existing.id
    }

    const created = await writeRecord(
      cfg.leadsTable,
      null,
      {
        ...fields,
        Email: input.customerEmail.trim().toLowerCase(),
        Stage: booking?.stage || "New",
        Source: airtableSourceLabel(input.leadSource),
        Notes: `Came in through the website booking form. Tracking: ${describeSource(input.leadSource)}.`,
      },
      [{ Source: FALLBACK_SOURCE }, { "Referral code": undefined }],
    )
    return created?.id || null
  } catch (err) {
    console.error("✗ Airtable lead sync failed:", err)
    return null
  }
}

/** Called after step 1/2 of the booking form (before a time is picked). */
export async function upsertAirtableLead(input: LeadInput & { status?: string }) {
  await saveLead(input)
}

/**
 * Moves the person's Lead to "Paint check booked" / "Booked", then adds the
 * booking to Jobs linked to that lead (Jobs' "Lead" field).
 */
export async function addAirtableBooking(input: LeadInput & {
  services: string[]
  addons: string[]
  totalAmount: number
  appointmentStartIso?: string | null
  // Partner-code discount already taken off totalAmount
  discountAmount?: number
  // Down payment bookings start as "Awaiting deposit" and only become "Booked"
  // once staff have checked the payment (see /api/bookings/status).
  depositRequired?: boolean
  holdExpiresIso?: string | null
  calendarEventId?: string | null
  // JSON copy of the booking, used later to send the confirmation + HubSpot deal
  bookingData?: string
}): Promise<string | null> {
  const cfg = config()
  if (!cfg) return null
  const awaitingDeposit = Boolean(input.depositRequired)

  const paintCheckOnly = input.services.length === 0 && input.addons.length > 0 && input.addons.every((a) => a === PAINT_CHECK)
  const { date, time } = manilaDateTime(input.appointmentStartIso)
  const everything = [...input.services, ...input.addons]
  const mainService = input.services[0] || input.addons[0] || ""

  const notes = [
    `Website booking${time ? ` at ${time}` : ""}.`,
    `Customer: ${input.customerName} · ${input.customerPhone} · ${input.customerEmail}`,
    vehicleText(input.vehicle) ? `Vehicle: ${vehicleText(input.vehicle)}` : "",
    `Booked: ${everything.join(", ") || "—"}`,
    `Tracking: ${describeSource(input.leadSource)}`,
    input.referralCode ? `Referral code: ${input.referralCode}` : "",
    input.discountAmount ? `Partner discount: -₱${input.discountAmount.toLocaleString()} (Price is after the discount)` : "",
  ]
    .filter(Boolean)
    .join("\n")

  try {
    const [leadId, customerId, partnerId] = await Promise.all([
      // A booking waiting for its down payment isn't "Booked" yet, so the Lead's
      // Stage is only moved forward once the payment is confirmed.
      saveLead(
        input,
        awaitingDeposit
          ? undefined
          : {
              stage: paintCheckOnly ? "Paint check booked" : "Booked",
              paintCheckDate: input.addons.includes(PAINT_CHECK) ? date || undefined : undefined,
            },
      ),
      saveCustomer(input),
      findPartnerByCode(input.referralCode || ""),
    ])
    const created = await writeRecord(
        cfg.jobsTable,
        null,
        {
          ...(leadId ? { Lead: [leadId] } : {}),
          ...(customerId ? { Customer: [customerId] } : {}),
          ...(input.referralCode ? { "Referral code used": input.referralCode } : {}),
          ...(partnerId ? { Partners: [partnerId] } : {}),
          ...(date ? { Date: date } : {}),
          ...(mainService ? { Service: mainService } : {}),
          Price: input.totalAmount,
          Status: awaitingDeposit ? "Awaiting deposit" : "Booked",
          Source: airtableSourceLabel(input.leadSource),
          Notes: notes,
          ...(input.customerEmail ? { "Customer email": input.customerEmail.trim().toLowerCase() } : {}),
          ...(awaitingDeposit ? { "Deposit required": true } : {}),
          ...(input.holdExpiresIso ? { "Hold expires": input.holdExpiresIso } : {}),
          ...(input.calendarEventId ? { "Calendar event ID": input.calendarEventId } : {}),
          ...(input.bookingData ? { "Booking data": input.bookingData } : {}),
        },
        [
          { Source: FALLBACK_SOURCE },
          { Service: undefined },
          { Lead: undefined, Customer: undefined, Partners: undefined, "Referral code used": undefined },
        ],
      )
    return created?.id || null
  } catch (err) {
    console.error("✗ Airtable booking sync failed:", err)
    return null
  }
}

// ---------------------------------------------------------------------------
// Jobs: read/update one booking (used by the down payment flow)
// ---------------------------------------------------------------------------

export type AirtableJob = { id: string; fields: Record<string, unknown> }

export function airtableConfigured() {
  return Boolean(config())
}

/** Reads one Jobs record by its record ID (recXXXXXXXXXXXXXX). */
export async function getAirtableJob(recordId: string): Promise<AirtableJob | null> {
  const cfg = config()
  if (!cfg || !/^rec[A-Za-z0-9]{14}$/.test(recordId)) return null
  const res = await request("GET", `${encodeURIComponent(cfg.jobsTable)}/${recordId}`)
  if (!res.ok) {
    console.error(`✗ Airtable ${cfg.jobsTable} read failed:`, res.status, JSON.stringify(res.data))
    return null
  }
  return res.data as AirtableJob
}

/** Lists Jobs records matching an Airtable formula (up to `max`). */
export async function listAirtableJobs(formula: string, max = 20): Promise<AirtableJob[]> {
  const cfg = config()
  if (!cfg) return []
  const res = await request(
    "GET",
    `${encodeURIComponent(cfg.jobsTable)}?maxRecords=${max}&filterByFormula=${encodeURIComponent(formula)}`,
  )
  if (!res.ok) {
    console.error(`✗ Airtable ${cfg.jobsTable} list failed:`, res.status, JSON.stringify(res.data))
    return []
  }
  return ((res.data as { records?: AirtableJob[] }).records || []) as AirtableJob[]
}

/** Updates fields on one Jobs record. Returns true when Airtable accepted it. */
export async function updateAirtableJob(recordId: string, fields: Record<string, unknown>) {
  const cfg = config()
  if (!cfg || !/^rec[A-Za-z0-9]{14}$/.test(recordId)) return false
  const res = await request("PATCH", `${encodeURIComponent(cfg.jobsTable)}/${recordId}`, { fields, typecast: true })
  if (!res.ok) console.error(`✗ Airtable ${cfg.jobsTable} update failed:`, res.status, JSON.stringify(res.data))
  return res.ok
}

/**
 * Attaches a file (e.g. the customer's payment screenshot) to a Jobs record.
 * Uses Airtable's upload endpoint, which takes files up to 5 MB as base64.
 */
export async function uploadAirtableJobAttachment(
  recordId: string,
  fieldName: string,
  file: { base64: string; contentType: string; filename: string },
) {
  const cfg = config()
  if (!cfg || !/^rec[A-Za-z0-9]{14}$/.test(recordId)) return false
  try {
    const res = await fetch(
      `https://content.airtable.com/v0/${cfg.baseId}/${recordId}/${encodeURIComponent(fieldName)}/uploadAttachment`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ contentType: file.contentType, file: file.base64, filename: file.filename }),
        cache: "no-store",
      },
    )
    if (!res.ok) console.error("✗ Airtable attachment upload failed:", res.status, await res.text().catch(() => ""))
    return res.ok
  } catch (err) {
    console.error("✗ Airtable attachment upload failed:", err)
    return false
  }
}

/** Moves the person's Lead to Stage "Booked" (after their down payment is confirmed). */
export async function markAirtableLeadBooked(input: LeadInput) {
  await saveLead(input, { stage: "Booked" })
}

// ---------------------------------------------------------------------------
// Leads from the customer chat (name + mobile number, no email)
// ---------------------------------------------------------------------------

export type ChatLeadInput = {
  name: string
  phone: string // 09XXXXXXXXX
  vehicle?: string
  interestedIn?: string[] // existing options of the "Interested in" field
  notes: string
}

/**
 * Saves a "please contact me" request from the website chat. Matched on phone
 * number: a returning person gets a new note on their existing lead, and nothing
 * else about them is changed. Returns null when it couldn't be saved.
 */
export async function saveAirtableChatLead(input: ChatLeadInput): Promise<"created" | "updated" | null> {
  const cfg = config()
  if (!cfg) return null
  try {
    const digits = input.phone.replace(/\D/g, "").slice(-10)
    const formula = encodeURIComponent(`RIGHT(REGEX_REPLACE({Phone}&'','[^0-9]',''),10)='${digits}'`)
    const res = await request("GET", `${encodeURIComponent(cfg.leadsTable)}?maxRecords=1&filterByFormula=${formula}`)
    if (!res.ok) console.error(`✗ Airtable ${cfg.leadsTable} lookup failed:`, res.status, JSON.stringify(res.data))
    const existing = res.ok
      ? (res.data as { records?: { id: string; fields: Record<string, unknown> }[] }).records?.[0]
      : undefined

    if (existing) {
      const oldNotes = typeof existing.fields.Notes === "string" ? existing.fields.Notes : ""
      const saved = await writeRecord(
        cfg.leadsTable,
        existing.id,
        {
          Notes: [oldNotes, input.notes].filter(Boolean).join("\n\n"),
          ...(!existing.fields.Vehicle && input.vehicle ? { Vehicle: input.vehicle } : {}),
        },
        [],
      )
      return saved ? "updated" : null
    }

    const created = await writeRecord(
      cfg.leadsTable,
      null,
      {
        Name: input.name,
        Phone: input.phone,
        Stage: "New",
        Source: "Website chat",
        Notes: input.notes,
        ...(input.vehicle ? { Vehicle: input.vehicle } : {}),
        ...(input.interestedIn?.length ? { "Interested in": input.interestedIn } : {}),
      },
      [{ Source: FALLBACK_SOURCE }, { "Interested in": undefined }],
    )
    return created ? "created" : null
  } catch (err) {
    console.error("✗ Airtable chat lead failed:", err)
    return null
  }
}
