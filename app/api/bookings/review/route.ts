// "Review payment" page for the owners, linked from the "Deposit to check" email.
//   GET  ?jobId=rec…&k=key → the payment details to check
//   POST { jobId, k, action: "confirm" | "cancel", depositPaid? }
// The key is a signature only this site can make (lib/booking-actions.ts), so the
// link works without logging in. It's a POST so email link scanners can't trigger it.

import { NextResponse } from "next/server"
import { cancelJob, confirmDepositJob, getAirtableJob, isValidReviewToken, parseStoredBooking } from "@/lib/booking-actions"

async function load(jobId: string, key: string) {
  if (!jobId || !isValidReviewToken(jobId, key)) return null
  return getAirtableJob(jobId)
}

function details(job: { id: string; fields: Record<string, unknown> }) {
  const f = job.fields
  const b = parseStoredBooking(f["Booking data"])
  const shots = Array.isArray(f["Payment screenshot"]) ? (f["Payment screenshot"] as { url?: string }[]) : []
  return {
    jobId: job.id,
    jobNumber: f["Job #"] ?? null,
    status: f.Status ?? "",
    confirmationSent: Boolean(f["Confirmation sent"]),
    customerName: b?.customerName ?? "",
    customerPhone: b?.customerPhone ?? "",
    customerEmail: b?.customerEmail ?? (f["Customer email"] as string) ?? "",
    serviceTitle: b?.serviceTitle ?? (f.Service as string) ?? "",
    scheduleLabel: b?.slotLabel ?? "",
    totalAmount: b?.totalAmount ?? (f.Price as number) ?? 0,
    depositAmount: b?.depositAmount ?? (f["Deposit due"] as number) ?? 0,
    depositPaid: (f["Deposit paid"] as number) ?? null,
    paymentMethod: (f["Payment method"] as { name?: string } | string | undefined) ?? "",
    paymentReference: (f["Payment reference"] as string) ?? "",
    payerName: (f["Payer name"] as string) ?? "",
    screenshotUrl: shots[0]?.url ?? null,
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const job = await load(searchParams.get("jobId") || "", searchParams.get("k") || "")
  if (!job) return NextResponse.json({ error: "This review link isn't valid." }, { status: 404 })
  return NextResponse.json(details(job))
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}))
  const job = await load(String(body.jobId || ""), String(body.k || ""))
  if (!job) return NextResponse.json({ error: "This review link isn't valid." }, { status: 404 })

  if (body.action === "confirm") {
    const paid = Number(body.depositPaid)
    const result = await confirmDepositJob(job, Number.isFinite(paid) && paid > 0 ? paid : undefined)
    if (!result.ok) return NextResponse.json({ error: `Couldn't confirm: ${result.detail}` }, { status: 409 })
  } else if (body.action === "cancel") {
    await cancelJob(job, "Cancelled from the Review payment page")
  } else {
    return NextResponse.json({ error: "Unknown action." }, { status: 400 })
  }

  const fresh = await getAirtableJob(job.id)
  return NextResponse.json(details(fresh || job))
}
