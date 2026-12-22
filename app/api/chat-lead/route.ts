import { NextResponse } from "next/server"
import { saveAirtableChatLead } from "@/lib/airtable"
import { ownerEmails, sendMail } from "@/lib/mailer"
import { findChatService } from "@/lib/chat-engine"

// "Talk to a person" form in the customer chat. This is the only thing the chat
// can write, and it can't read anything back: the answer is the same whether or
// not we already know the phone number.
//
// POST { name, phone, consent: true, vehicle?, condition?, services?: string[], paintCheck? }
//   200 { ok: true }
//   400 { error: "name" | "phone" | "consent" }
//   429 { error: "limit" }
//   502 { error: "failed" }

export const dynamic = "force-dynamic"

// Kept in memory, so each server instance counts on its own (same as /api/referral-code).
const WINDOW_MS = 60 * 60 * 1000
const MAX_PER_WINDOW = 5
const hits = new Map<string, number[]>()

function rateLimited(ip: string) {
  const now = Date.now()
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS)
  recent.push(now)
  hits.set(ip, recent)
  if (hits.size > 5000) {
    for (const [key, times] of hits) if (times.every((t) => now - t >= WINDOW_MS)) hits.delete(key)
  }
  return recent.length > MAX_PER_WINDOW
}

const clean = (value: unknown, max: number) =>
  typeof value === "string" ? value.replace(/[\u0000-\u001f<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : ""

/** Accepts 0917…, 917…, 63917… and +63917…; returns 09XXXXXXXXX or "". */
function philippineMobile(value: unknown) {
  const match = clean(value, 30).replace(/\D/g, "").match(/^(?:63|0)?(9\d{9})$/)
  return match ? `0${match[1]}` : ""
}

export async function POST(request: Request) {
  // Only our own pages may send this form
  const origin = request.headers.get("origin")
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host")
  if (origin && host && !origin.endsWith(`//${host}`)) {
    return NextResponse.json({ error: "failed" }, { status: 403 })
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body !== "object") return NextResponse.json({ error: "failed" }, { status: 400 })
  // Hidden field that only bots fill in
  if (body.website) return NextResponse.json({ ok: true })

  const name = clean(body.name, 80)
  const phone = philippineMobile(body.phone)
  if (name.length < 2) return NextResponse.json({ error: "name" }, { status: 400 })
  if (!phone) return NextResponse.json({ error: "phone" }, { status: 400 })
  if (body.consent !== true) return NextResponse.json({ error: "consent" }, { status: 400 })

  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown"
  if (rateLimited(ip)) return NextResponse.json({ error: "limit" }, { status: 429 })

  const vehicle = clean(body.vehicle, 80)
  const condition = clean(body.condition, 80)
  const services = (Array.isArray(body.services) ? body.services : [])
    .slice(0, 4)
    .map((slug) => findChatService(String(slug)))
    .filter((s) => s !== undefined)
  const paintCheck = body.paintCheck === true
  const interestedIn = Array.from(
    new Set([...(paintCheck ? ["Free Paint Check"] : []), ...services.flatMap((s) => (s.crmInterest ? [s.crmInterest] : []))]),
  )

  const when = new Date().toLocaleString("en-US", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" })
  const notes = [
    `Website chat, ${when}: asked to be contacted, and agreed to it on the form.`,
    `Name given: ${name}`,
    paintCheck ? "Wants: Free Paint Check" : "",
    services.length ? `Asked about: ${services.map((s) => s.name).join(", ")}` : "",
    vehicle ? `Vehicle: ${vehicle}` : "",
    condition ? `Condition: ${condition}` : "",
  ]
    .filter(Boolean)
    .join("\n")

  const saved = await saveAirtableChatLead({ name, phone, vehicle, interestedIn, notes })

  // New leads show up in Airtable as "New". Email the shop when that isn't enough:
  // the save failed, or the note went onto an older lead nobody may be watching.
  if (saved !== "created") {
    const text = `${notes}\nPhone: ${phone}\n\n${saved ? "Added to this person's existing lead in Airtable." : "This could NOT be saved in Airtable. Please add it by hand."}`
    const html = `<pre style="font:14px/1.5 sans-serif;white-space:pre-wrap">${text.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</pre>`
    const emailed = await sendMail({ to: ownerEmails(), subject: `Website chat: ${name} wants to be contacted`, text, html })
    if (!saved && !emailed) return NextResponse.json({ error: "failed" }, { status: 502 })
  }

  return NextResponse.json({ ok: true })
}
