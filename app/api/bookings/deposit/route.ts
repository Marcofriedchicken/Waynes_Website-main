// Down payment step of a booking.
//   GET  ?jobId=rec…&t=token  → what the customer owes and whether the slot is still held
//   POST {jobId, token, method, reference, payerName, screenshot?}
//        → saves the payment reference on the Airtable job, keeps the slot held
//          until staff check it, and emails the owners "Deposit to check".
// The token comes from the booking response / payment email (lib/booking-hold.ts).

import { NextResponse } from "next/server"
import { getAirtableJob, updateAirtableJob, uploadAirtableJobAttachment } from "@/lib/airtable"
import { isValidPaymentToken, patchCalendarEvent } from "@/lib/booking-hold"
import { ownerDepositToCheckEmail, reviewLink, type StoredBooking } from "@/lib/booking-emails"
import { reviewToken } from "@/lib/booking-actions"
import { PAYMENT_METHODS } from "@/lib/deposit"
import { sendMail, ownerEmails } from "@/lib/mailer"

const MAX_SCREENSHOT_BYTES = 4 * 1024 * 1024
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic"]

function parseBooking(raw: unknown): StoredBooking | null {
  try {
    return typeof raw === "string" ? (JSON.parse(raw) as StoredBooking) : null
  } catch {
    return null
  }
}

async function loadJob(jobId: string, token: string) {
  if (!jobId || !isValidPaymentToken(jobId, token)) return { error: "This payment link isn't valid.", status: 404 as const }
  const job = await getAirtableJob(jobId)
  if (!job) return { error: "We couldn't find this booking. Please call us at 0917-376-3348.", status: 404 as const }
  return { job }
}

function summary(job: { id: string; fields: Record<string, unknown> }) {
  const f = job.fields
  const booking = parseBooking(f["Booking data"])
  const status = String(f.Status || "")
  const holdExpires = typeof f["Hold expires"] === "string" ? (f["Hold expires"] as string) : null
  const referenceSent = Boolean(f["Payment reference"])
  const expired = status === "Awaiting deposit" && !referenceSent && holdExpires ? Date.parse(holdExpires) < Date.now() : false
  return {
    jobId: job.id,
    jobNumber: f["Job #"] ?? null,
    status: expired ? "Expired" : status,
    referenceSent,
    holdExpiresIso: holdExpires,
    totalAmount: booking?.totalAmount ?? (f.Price as number) ?? 0,
    depositAmount: booking?.depositAmount ?? (f["Deposit due"] as number) ?? 0,
    serviceTitle: booking?.serviceTitle ?? (f.Service as string) ?? "",
    scheduleLabel: booking?.slotLabel ?? "",
    customerName: booking?.customerName ?? "",
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const result = await loadJob(searchParams.get("jobId") || "", searchParams.get("t") || "")
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json(summary(result.job))
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 })

    const result = await loadJob(String(body.jobId || ""), String(body.token || ""))
    if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status })
    const job = result.job
    const info = summary(job)

    if (info.status === "Booked") return NextResponse.json({ ok: true, alreadyConfirmed: true, ...info })
    if (info.status === "Expired" || info.status === "Cancelled") {
      return NextResponse.json(
        { error: "Sorry, the hold on this slot has ended. Please call or text 0917-376-3348 and we'll sort out a new time." },
        { status: 409 },
      )
    }
    if (info.status !== "Awaiting deposit") {
      return NextResponse.json({ error: "This booking isn't waiting for a down payment." }, { status: 409 })
    }

    const method = String(body.method || "")
    const reference = String(body.reference || "").replace(/\s+/g, " ").trim()
    const payerName = String(body.payerName || "").replace(/\s+/g, " ").trim()
    if (!PAYMENT_METHODS.some((m) => m.id === method)) {
      return NextResponse.json({ error: "Pick how you paid." }, { status: 400 })
    }
    if (reference.length < 4 || reference.length > 40) {
      return NextResponse.json({ error: "Enter the reference number from your payment receipt." }, { status: 400 })
    }
    if (payerName.length < 2 || payerName.length > 80) {
      return NextResponse.json({ error: "Enter the name on the account you paid from." }, { status: 400 })
    }

    // Optional screenshot, sent as base64
    let screenshot: { base64: string; contentType: string; filename: string } | null = null
    if (body.screenshot?.base64) {
      const contentType = String(body.screenshot.contentType || "")
      const base64 = String(body.screenshot.base64).replace(/^data:[^,]+,/, "")
      const bytes = Math.floor((base64.length * 3) / 4)
      if (!ALLOWED_TYPES.includes(contentType) || bytes > MAX_SCREENSHOT_BYTES) {
        return NextResponse.json({ error: "The screenshot must be a photo under 4 MB." }, { status: 400 })
      }
      const ext = contentType.split("/")[1] || "jpg"
      screenshot = { base64, contentType, filename: `payment-job-${info.jobNumber ?? job.id}.${ext}` }
    }

    const stamp = new Date().toLocaleString("en-US", { timeZone: "Asia/Manila" })
    const notes = [job.fields.Notes, `Payment reference sent ${stamp}: ${method} ${reference} (${payerName}).`]
      .filter(Boolean)
      .join("\n")
    const saved = await updateAirtableJob(job.id, {
      "Payment method": method,
      "Payment reference": reference,
      "Payer name": payerName,
      Notes: notes,
    })
    if (!saved) {
      return NextResponse.json(
        { error: "We couldn't save your reference just now. Please try again, or text it to 0917-376-3348." },
        { status: 503 },
      )
    }

    const screenshotSaved = screenshot ? await uploadAirtableJobAttachment(job.id, "Payment screenshot", screenshot) : false

    // Keep holding the slot until staff check the payment
    const eventId = typeof job.fields["Calendar event ID"] === "string" ? (job.fields["Calendar event ID"] as string) : ""
    if (eventId) await patchCalendarEvent(eventId, { wdRefSubmitted: "1" })

    const booking = parseBooking(job.fields["Booking data"])
    if (booking) {
      const mail = ownerDepositToCheckEmail(booking, {
        jobNumber: info.jobNumber as number | null,
        method,
        reference,
        payerName,
        hasScreenshot: screenshotSaved,
        review: reviewLink(job.id, reviewToken(job.id)),
      })
      await sendMail({ to: ownerEmails(), replyTo: booking.customerEmail, ...mail })
    }

    return NextResponse.json({ ok: true, ...info, referenceSent: true, screenshotSaved })
  } catch (error) {
    console.error("✗ Deposit submit failed:", error)
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 })
  }
}
