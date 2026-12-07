// Called by the Airtable automation "Website: booking status changed" whenever a
// Jobs record's Status changes. Body: { recordId: "rec…" }, header x-webhook-secret.
//
//   Booked    (down payment job, not yet confirmed) → removes "DEPOSIT PENDING" from the
//             calendar event, emails the customer "Booking Confirmed", creates the
//             HubSpot deal, adds the Google Sheet row, moves the Lead to "Booked".
//   Cancelled → deletes the calendar event so the slot opens up again.
//   Anything else → nothing to do.
//
// Safe to call more than once: "Confirmation sent" stops a second confirmation email.

import { NextResponse } from "next/server"
import { getAirtableJob, updateAirtableJob, markAirtableLeadBooked } from "@/lib/airtable"
import { PENDING_PREFIX, deleteCalendarEvent, getCalendarEvent, isValidWebhookSecret, patchCalendarEvent } from "@/lib/booking-hold"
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

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}))
  const secret = request.headers.get("x-webhook-secret") || body?.secret
  if (!isValidWebhookSecret(secret)) {
    return NextResponse.json({ error: "Not allowed." }, { status: 401 })
  }

  const recordId = String(body?.recordId || "")
  const job = await getAirtableJob(recordId)
  if (!job) return NextResponse.json({ error: "Job not found." }, { status: 404 })

  const f = job.fields
  const status = String(f.Status || "")
  const eventId = typeof f["Calendar event ID"] === "string" ? (f["Calendar event ID"] as string) : ""

  // ---- Cancelled: free the slot ----
  if (status === "Cancelled") {
    if (!eventId) return NextResponse.json({ ok: true, action: "none", reason: "no calendar event" })
    const deleted = await deleteCalendarEvent(eventId)
    if (deleted) await updateAirtableJob(job.id, { "Calendar event ID": "" })
    return NextResponse.json({ ok: deleted, action: "slot released" })
  }

  // ---- Booked: confirm a down payment booking ----
  if (status !== "Booked") return NextResponse.json({ ok: true, action: "none", reason: `status ${status}` })
  if (!f["Deposit required"]) return NextResponse.json({ ok: true, action: "none", reason: "no down payment needed" })
  if (f["Confirmation sent"]) return NextResponse.json({ ok: true, action: "none", reason: "already confirmed" })

  let booking: StoredBooking | null = null
  try {
    booking = JSON.parse(String(f["Booking data"] || "")) as StoredBooking
  } catch {
    booking = null
  }
  if (!booking) return NextResponse.json({ error: "This job has no website booking data." }, { status: 422 })

  const depositPaid = Number(f["Deposit paid"]) > 0 ? Number(f["Deposit paid"]) : booking.depositAmount

  // 1. Calendar: drop the "pending" label and stop the hold from ever expiring
  if (eventId) {
    const event = await getCalendarEvent(eventId)
    if (event) {
      const summary = String(event.summary || "").replace(PENDING_PREFIX, "")
      await patchCalendarEvent(eventId, { wdDeposit: "paid" }, summary)
    } else {
      console.warn(`⚠ Calendar event for job ${job.id} is gone; the slot isn't held on the calendar`)
    }
  }

  // 2. Confirmation email to the customer
  const mail = bookingConfirmedEmail(booking, depositPaid)
  const sent = await sendMail({ to: booking.customerEmail, ...mail })

  // 3. Record it first, so a retry never sends the email twice
  await updateAirtableJob(job.id, {
    "Confirmation sent": new Date().toISOString(),
    ...(Number(f["Deposit paid"]) > 0 ? {} : { "Deposit paid": depositPaid }),
  })

  // 4. HubSpot deal, Google Sheet row and Lead stage, same as an instant booking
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

  return NextResponse.json({ ok: true, action: "confirmed", emailSent: Boolean(sent) })
}
