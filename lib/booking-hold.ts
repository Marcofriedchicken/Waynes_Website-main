// Holding a slot while a down payment is pending.
//
// A down payment booking puts a Google Calendar event on the shop calendar right
// away (so nobody else can take the slot), titled "⏳ DEPOSIT PENDING – ...".
// Its private properties say when the hold runs out and whether the customer has
// sent a payment reference:
//   wdDeposit      "pending" | "paid"
//   wdHoldExpires  ISO time the hold ends if no reference is sent
//   wdRefSubmitted "1" once the customer sent a reference (then it waits for staff)
//   wdJobId        Airtable Jobs record ID
// Expired holds are ignored by /api/availability and removed (see releaseExpiredHolds).

import crypto from "crypto"
import { getCalendarClient, getCalendarId } from "@/lib/google-calendar"
import { updateAirtableJob, getAirtableJob } from "@/lib/airtable"

export const PENDING_PREFIX = "⏳ DEPOSIT PENDING – "

type CalendarEventLike = {
  id?: string | null
  summary?: string | null
  extendedProperties?: { private?: Record<string, string> | null } | null
}

function secret() {
  // BOOKING_WEBHOOK_SECRET is also what the Airtable automation sends.
  // Falls back to the Airtable token so payment links still work if it isn't set yet.
  return process.env.BOOKING_WEBHOOK_SECRET || process.env.AIRTABLE_TOKEN || ""
}

/** Short signature that proves a payment link was made by this site for this job. */
export function paymentToken(jobId: string) {
  const key = secret()
  if (!key) return ""
  return crypto.createHmac("sha256", key).update(`deposit:${jobId}`).digest("hex").slice(0, 32)
}

export function isValidPaymentToken(jobId: string, token: string) {
  const expected = paymentToken(jobId)
  if (!expected || typeof token !== "string" || token.length !== expected.length) return false
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(token))
}

/** Checks the secret sent by the Airtable automation. */
export function isValidWebhookSecret(value: string | null | undefined) {
  const expected = process.env.BOOKING_WEBHOOK_SECRET
  if (!expected || !value || value.length !== expected.length) return false
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(value))
}

export function isPendingHold(event: CalendarEventLike) {
  return event.extendedProperties?.private?.wdDeposit === "pending"
}

/** A pending hold whose 30 minutes ran out before the customer sent a reference. */
export function isExpiredHold(event: CalendarEventLike, now = Date.now()) {
  const p = event.extendedProperties?.private
  if (!p || p.wdDeposit !== "pending" || p.wdRefSubmitted === "1") return false
  const expires = Date.parse(p.wdHoldExpires || "")
  return Number.isFinite(expires) && expires < now
}

export function holdProperties(holdExpiresIso: string) {
  return { private: { wdDeposit: "pending", wdHoldExpires: holdExpiresIso, wdRefSubmitted: "0" } }
}

function calendarReady() {
  return Boolean(
    process.env.GOOGLE_SERVICE_ACCOUNT_CLIENT_EMAIL &&
      process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY &&
      process.env.GOOGLE_CALENDAR_ID,
  )
}

/** Adds/overwrites private properties on a calendar event (and optionally its title). */
export async function patchCalendarEvent(eventId: string, props: Record<string, string>, summary?: string) {
  if (!calendarReady() || !eventId) return false
  try {
    const calendar = getCalendarClient()
    const calendarId = getCalendarId()
    const current = await calendar.events.get({ calendarId, eventId })
    await calendar.events.patch({
      calendarId,
      eventId,
      requestBody: {
        ...(summary ? { summary } : {}),
        extendedProperties: {
          private: { ...(current.data.extendedProperties?.private || {}), ...props },
        },
      },
    })
    return true
  } catch (err) {
    console.error("✗ Calendar event update failed:", err instanceof Error ? err.message : err)
    return false
  }
}

/** Reads a calendar event; null if it's gone. */
export async function getCalendarEvent(eventId: string) {
  if (!calendarReady() || !eventId) return null
  try {
    const res = await getCalendarClient().events.get({ calendarId: getCalendarId(), eventId })
    return res.data.status === "cancelled" ? null : res.data
  } catch {
    return null
  }
}

/** Deletes a calendar event. An event that's already gone counts as done. */
export async function deleteCalendarEvent(eventId: string) {
  if (!calendarReady() || !eventId) return false
  try {
    await getCalendarClient().events.delete({ calendarId: getCalendarId(), eventId })
    return true
  } catch (err: any) {
    const code = err?.code || err?.response?.status
    if (code === 404 || code === 410) return true
    console.error("✗ Calendar event delete failed:", err instanceof Error ? err.message : err)
    return false
  }
}

/**
 * Frees slots held for customers who never sent a payment reference:
 * deletes the calendar event and marks the Airtable job Cancelled.
 */
export async function releaseExpiredHolds(events: CalendarEventLike[]) {
  const expired = events.filter((e) => e.id && isExpiredHold(e))
  await Promise.allSettled(
    expired.map(async (event) => {
      await deleteCalendarEvent(event.id!)
      const jobId = event.extendedProperties?.private?.wdJobId
      if (!jobId) return
      const job = await getAirtableJob(jobId)
      if (job?.fields.Status !== "Awaiting deposit") return
      const stamp = new Date().toLocaleString("en-US", { timeZone: "Asia/Manila" })
      const notes = [job.fields.Notes, `Hold expired ${stamp}: no payment reference was sent, slot released.`]
        .filter(Boolean)
        .join("\n")
      await updateAirtableJob(jobId, { Status: "Cancelled", Notes: notes, "Calendar event ID": "" })
      console.log(`✓ Released expired hold for job ${jobId}`)
    }),
  )
  return expired.length
}
