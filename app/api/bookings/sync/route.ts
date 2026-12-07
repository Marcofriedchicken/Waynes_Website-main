// Daily safety net (Vercel cron, see vercel.json): finishes down payment jobs whose
// Status was changed by hand in Airtable. The same check also runs whenever someone
// loads available times, so in practice it happens within minutes.

import { NextResponse } from "next/server"
import { syncManualStatusChanges } from "@/lib/booking-actions"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  return NextResponse.json(await syncManualStatusChanges(true))
}
