// Copies leads and bookings into Airtable for dashboards.
// Does nothing unless AIRTABLE_TOKEN and AIRTABLE_BASE_ID are set, and never
// throws — a failed Airtable write must not break a lead or booking.
//
// Tables (names can be changed with the env vars below):
//   Leads    — one row per person (matched on Email); Status goes Lead -> Booked
//   Bookings — one row per booking

type LeadSourceInput = { source?: string; medium?: string; campaign?: string } | null | undefined

const API = "https://api.airtable.com/v0"

function config() {
  const token = process.env.AIRTABLE_TOKEN
  const baseId = process.env.AIRTABLE_BASE_ID
  if (!token || !baseId) return null
  return {
    token,
    baseId,
    leadsTable: process.env.AIRTABLE_LEADS_TABLE || "Leads",
    bookingsTable: process.env.AIRTABLE_BOOKINGS_TABLE || "Bookings",
  }
}

function sourceFields(src: LeadSourceInput) {
  return {
    Source: src?.source || "unknown",
    Medium: src?.medium || "",
    Campaign: src?.campaign || "",
  }
}

async function airtableRequest(method: "POST" | "PATCH", table: string, body: unknown) {
  const cfg = config()
  if (!cfg) return
  try {
    const res = await fetch(`${API}/${cfg.baseId}/${encodeURIComponent(table)}`, {
      method,
      headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
    if (!res.ok) {
      console.error(`✗ Airtable ${table} write failed:`, res.status, await res.text())
    }
  } catch (err) {
    console.error(`✗ Airtable ${table} write failed:`, err)
  }
}

/** Adds or updates the person in the Leads table. */
export async function upsertAirtableLead(input: {
  customerName: string
  customerEmail: string
  customerPhone: string
  vehicle?: { make?: string; model?: string; year?: string; type?: string }
  leadSource?: LeadSourceInput
  status: "Lead" | "Booked"
}) {
  const cfg = config()
  if (!cfg || !input.customerEmail) return

  const vehicle = [input.vehicle?.year, input.vehicle?.make, input.vehicle?.model].filter(Boolean).join(" ")
  const fields: Record<string, string> = {
    Name: input.customerName,
    Email: input.customerEmail.trim().toLowerCase(),
    Phone: input.customerPhone,
    Status: input.status,
    "Last Activity": new Date().toISOString(),
  }
  if (vehicle) fields.Vehicle = vehicle
  if (input.vehicle?.type) fields["Vehicle Type"] = input.vehicle.type
  // Only tag the source on a lead's first save (status Lead) so a later
  // untagged visit doesn't overwrite the QR/ad that brought them in.
  if (input.status === "Lead" && input.leadSource?.source) Object.assign(fields, sourceFields(input.leadSource))

  await airtableRequest("PATCH", cfg.leadsTable, {
    performUpsert: { fieldsToMergeOn: ["Email"] },
    typecast: true,
    records: [{ fields }],
  })
}

/** Adds one row to the Bookings table and marks the person as Booked in Leads. */
export async function addAirtableBooking(input: {
  bookingId?: string
  customerName: string
  customerEmail: string
  customerPhone: string
  services: string
  addons: string
  totalAmount: number
  vehicle?: { make?: string; model?: string; year?: string; type?: string }
  appointmentStartIso?: string | null
  leadSource?: LeadSourceInput
}) {
  const cfg = config()
  if (!cfg) return

  const vehicle = [input.vehicle?.year, input.vehicle?.make, input.vehicle?.model].filter(Boolean).join(" ")
  const fields: Record<string, string | number> = {
    "Booking ID": input.bookingId || "",
    "Booked At": new Date().toISOString(),
    Name: input.customerName,
    Email: input.customerEmail.trim().toLowerCase(),
    Phone: input.customerPhone,
    Services: input.services,
    "Add-ons": input.addons,
    "Total (PHP)": input.totalAmount,
    Vehicle: vehicle,
    "Vehicle Type": input.vehicle?.type || "",
    ...sourceFields(input.leadSource),
  }
  if (input.appointmentStartIso) fields.Appointment = input.appointmentStartIso

  await Promise.all([
    airtableRequest("POST", cfg.bookingsTable, { typecast: true, records: [{ fields }] }),
    upsertAirtableLead({ ...input, status: "Booked" }),
  ])
}
