import { NextResponse } from "next/server"
import { checkPartnerCode } from "@/lib/airtable"
import { normalizeReferralCode } from "@/lib/referral-code"

// Checks a partner / referral code typed on the booking form (step 2) against
// the Partners table in Airtable. The Airtable token stays on the server: the
// browser only learns whether the code is valid and the partner's name.
//
// POST { code: "TEN8NINE" } →
//   200 { status: "valid", code, partnerName }
//   200 { status: "invalid", code }
//   200 { status: "unavailable", code }  Airtable couldn't be reached; the form lets the customer continue
//   429 { status: "rate_limited" }       too many checks from one visitor

export const dynamic = "force-dynamic"

// Simple per-visitor limit so nobody can guess codes by trying thousands of them.
// Kept in memory, so each server instance counts on its own; good enough here.
const WINDOW_MS = 60_000
const MAX_CHECKS_PER_WINDOW = 15
const hits = new Map<string, number[]>()

function rateLimited(ip: string) {
  const now = Date.now()
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS)
  recent.push(now)
  hits.set(ip, recent)
  if (hits.size > 5000) {
    for (const [key, times] of hits) if (times.every((t) => now - t >= WINDOW_MS)) hits.delete(key)
  }
  return recent.length > MAX_CHECKS_PER_WINDOW
}

export async function POST(request: Request) {
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown"
  if (rateLimited(ip)) {
    return NextResponse.json({ status: "rate_limited" }, { status: 429 })
  }

  const body = (await request.json().catch(() => ({}))) as { code?: unknown }
  const code = normalizeReferralCode(body.code)
  if (!code) return NextResponse.json({ status: "invalid", code })

  const result = await checkPartnerCode(code)
  if (result.status === "valid") {
    return NextResponse.json({ status: "valid", code, partnerName: result.partnerName })
  }
  return NextResponse.json({ status: result.status, code })
}
