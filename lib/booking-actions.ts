// Confirming or cancelling a down payment booking. Used by:
//   - the "Review payment" page linked from the "Deposit to check" email (/review/[jobId])
//   - the backup sync that notices Status changes made directly in Airtable
//   - /api/bookings/status (for an Airtable automation, if the base is ever on a paid plan)

import crypto from "crypto"
import {
  getAirtableJob,
  listAirtableJobs,
  markAirtableLeadBooked,
  updateAirtableJob,
  type AirtableJob,
} from "@/lib/airtable"
import { PENDING_PREFIX, deleteCalendarEvent, getCalendarEvent, patchCalendarEvent } from "@/lib/booking-hold"
import { bookingConfirmedEmail, type StoredBooking } from "@/lib/booking-emails"
import { sendMail } from "@/lib/mailer"
import { syncBookingToHubSpot } from "@/lib/hubspot"
import {
  appendBookingToSheet,
  formatAddons,
  formatAppointmentDate,
  formatAppointmentTime,
  formatVehicle,
  generateBookingId,
} from "@/lib/google-sheets"

export function parseStoredBooking(raw: unknown): StoredBooking | null {
  try {
    return typeof raw === "string" && raw ? (JSON.parse(raw) as StoredBooking) : null
  } catch {
    return null
  }
}

function eventIdOf(job: AirtableJob) {
  return typeof job.fields["Calendar event ID"] === "string" ? (job.fields["Calendar event ID"] as string) : ""
}

function appendNote(job: AirtableJob, line: string) {
  const stamp = new Date().toLocaleString("en-US", { timeZone: "Asia/Manila" })
  return [job.fields.Notes, `${line} (${stamp})`].filter(Boolean).join("\n")
}

// ---------------------------------------------------------------------------
// Signed links for the owners' "Review payment" page
// ---------------------------------------------------------------------------

function reviewKey() {
  return process.env.BOOKING_WEBHOOK_SECRET || process.env.AIRTABLE_TOKEN || ""
}

export function reviewToken(jobId: string) {
  const key = reviewKey()
  if (!key) return ""
  return crypto.createHmac("sha256", key).update(`review:${jobId}`).digest("hex").slice(0, 40)
}

export function isValidReviewToken(jobId: string, token: string) {
  const expected = reviewToken(jobId)
  if (!expected || typeof token !== "string" || token.length !== expected.length) return false
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(token))
}

// ---------------------------------------------------------------------------
// Confirm: payment checked → Booked + confirmation email + HubSpot deal
// ---------------------------------------------------------------------------

export type ActionResult = { ok: boolean; action: string; detail?: string; emailSent?: boolean }

/**
 * Finishes a down payment booking once staff have found the payment.
 * Sets Status "Booked" (if not already), sends the "Booking Confirmed" email once,
 * removes "DEPOSIT PENDING" from the calendar, creates the HubSpot deal and Sheet row.
 */
export async function confirmDepositJob(job: AirtableJob, depositPaidInput?: number): Promise<ActionResult> {
  const f = job.fields
  if (!f["Deposit required"]) return { ok: true, action: "none", detail: "no down payment needed" }
  if (f["Confirmation sent"]) return { ok: true, action: "none", detail: "already confirmed" }
  if (f.Status === "Cancelled") return { ok: false, action: "none", detail: "this booking was cancelled" }

  const booking = parseStoredBooking(f["Booking data"])
  if (!booking) return { ok: false, action: "none", detail: "this job has no website booking data" }

  const existingPaid = Number(f["Deposit paid"]) > 0 ? Number(f["Deposit paid"]) : 0
  const depositPaid = depositPaidInput && depositPaidInput > 0 ? depositPaidInput : existingPaid || booking.depositAmount

  // 1. Record it in Airtable first, so a second click/sync never sends the email twice
  const saved = await updateAirtableJob(job.id, {
    Status: "Booked",
    "Deposit paid": depositPaid,
    "Confirmation sent": new Date().toISOString(),
    Notes: appendNote(job, `Down payment ₱${depositPaid.toLocaleString()} confirmed, booking confirmed`),
  })
  if (!saved) return { ok: false, action: "none", detail: "couldn't update Airtable" }

  // 2. Calendar: drop the "pending" label so the hold never expires
  const eventId = eventIdOf(job)
  if (eventId) {
    const event = await getCalendarEvent(eventId)
    if (event) {
      await patchCalendarEvent(eventId, { wdDeposit: "paid" }, String(event.summary || "").replace(PENDING_PREFIX, ""))
    } else {
      console.warn(`⚠ Calendar event for job ${job.id} is gone; the slot isn't held on the calendar`)
    }
  }

  // 3. Confirmation email
  const sent = await sendMail({ to: booking.customerEmail, ...bookingConfirmedEmail(booking, depositPaid) })

  // 4. HubSpot deal, Lead stage and Google Sheet row, same as an instant booking
  await Promise.allSettled([
    syncBookingToHubSpot({
      customerName: booking.customerName,
      customerEmail: booking.customerEmail,
      customerPhone: booking.customerPhone,
      vehicle: booking.vehicle,
      leadSource: booking.leadSource,
      referralCode: booking.referralCode,
      serviceTitle: booking.serviceTitle,
      serviceTitles: booking.serviceTitles,
      addons: booking.addons,
      totalAmount: booking.totalAmount,
      appointmentStartIso: booking.appointmentStartIso,
    }),
    markAirtableLeadBooked({
      customerName: booking.customerName,
      customerEmail: booking.customerEmail,
      customerPhone: booking.customerPhone,
      vehicle: booking.vehicle,
      leadSource: booking.leadSource,
      referralCode: booking.referralCode,
    }),
    process.env.GOOGLE_SHEET_ID
      ? appendBookingToSheet({
          bookingId: generateBookingId(),
          dateSubmitted: new Date().toLocaleString("en-US", { timeZone: "Asia/Manila" }),
          customerName: booking.customerName,
          customerEmail: booking.customerEmail,
          customerPhone: booking.customerPhone,
          service: booking.serviceTitle,
          addons: formatAddons(booking.addons),
          totalAmount: `PHP ${booking.totalAmount.toLocaleString()}`,
          vehicle: formatVehicle(booking.vehicle),
          appointmentDate: booking.appointmentDate ? formatAppointmentDate(booking.appointmentDate) : booking.slotLabel,
          appointmentTime: booking.appointmentTime ? formatAppointmentTime(booking.appointmentTime) : "",
        })
      : Promise.resolve(),
  ])

  console.log(`✓ Down payment booking confirmed: job ${job.id}`)
  return { ok: true, action: "confirmed", emailSent: Boolean(sent) }
}

// ---------------------------------------------------------------------------
// Cancel: free the slot
// ---------------------------------------------------------------------------

/** Sets Status "Cancelled" (if not already) and deletes the calendar event. */
export async function cancelJob(job: AirtableJob, reason = "Booking cancelled"): Promise<ActionResult> {
  const eventId = eventIdOf(job)
  const deleted = eventId ? await deleteCalendarEvent(eventId) : true
  const fields: Record<string, unknown> = {}
  if (job.fields.Status !== "Cancelled") {
    fields.Status = "Cancelled"
    fields.Notes = appendNote(job, `${reason}, slot released`)
  }
  if (eventId && deleted) fields["Calendar event ID"] = ""
  if (Object.keys(fields).length) await updateAirtableJob(job.id, fields)
  return { ok: deleted, action: "cancelled", detail: deleted ? "slot released" : "couldn't remove the calendar event" }
}

// ---------------------------------------------------------------------------
// Backup sync: Status changed by hand in Airtable
// ---------------------------------------------------------------------------

let lastSync = 0

/**
 * Finds down payment jobs that staff set to Booked/Cancelled directly in Airtable
 * and finishes them (confirmation email / free the slot). Runs at most once a minute
 * unless forced; called from /api/availability and the daily cron.
 */
export async function syncManualStatusChanges(force = false) {
  if (!force && Date.now() - lastSync < 60_000) return { skipped: true, confirmed: 0, cancelled: 0 }
  lastSync = Date.now()
  const formula =
    "AND({Deposit required}, OR(AND({Status}='Booked', {Confirmation sent}=BLANK()), AND({Status}='Cancelled', {Calendar event ID}!='')))"
  const jobs = await listAirtableJobs(formula, 20)
  let confirmed = 0
  let cancelled = 0
  for (const job of jobs) {
    if (job.fields.Status === "Booked") {
      const r = await confirmDepositJob(job)
      if (r.action === "confirmed") confirmed++
    } else if (job.fields.Status === "Cancelled") {
      const r = await cancelJob(job)
      if (r.ok) cancelled++
    }
  }
  if (confirmed || cancelled) console.log(`✓ Synced Airtable status changes: ${confirmed} confirmed, ${cancelled} cancelled`)
  return { skipped: false, confirmed, cancelled }
}

export { getAirtableJob }
