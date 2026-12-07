// For an Airtable automation (needs a paid Airtable plan, so not used right now):
// POST { recordId } with header x-webhook-secret when a job's Status changes.
// Booked → confirms a down payment booking; Cancelled → frees the slot.
// Without the automation, the same work is done by the "Review payment" page and
// the backup sync (lib/booking-actions.ts).

import { NextResponse } from "next/server"
import { isValidWebhookSecret } from "@/lib/booking-hold"
import { cancelJob, confirmDepositJob, getAirtableJob } from "@/lib/booking-actions"

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}))
  const secret = request.headers.get("x-webhook-secret") || body?.secret
  if (!isValidWebhookSecret(secret)) return NextResponse.json({ error: "Not allowed." }, { status: 401 })

  const job = await getAirtableJob(String(body?.recordId || ""))
  if (!job) return NextResponse.json({ error: "Job not found." }, { status: 404 })

  if (job.fields.Status === "Cancelled") return NextResponse.json(await cancelJob(job))
  if (job.fields.Status === "Booked") return NextResponse.json(await confirmDepositJob(job))
  return NextResponse.json({ ok: true, action: "none", detail: `status ${job.fields.Status}` })
}
