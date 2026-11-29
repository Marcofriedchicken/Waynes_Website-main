import { NextResponse } from "next/server"
import nodemailer from "nodemailer"
import { Resend } from "resend"

// Daily report email, run by the Vercel cron in vercel.json at 8:00 AM Manila time (00:00 UTC).
// Pulls yesterday's new leads and bookings, plus today's appointments, from HubSpot.
//
// Env: HUBSPOT_ACCESS_TOKEN, CRON_SECRET (Vercel sends it automatically),
//      DAILY_REPORT_EMAILS (comma-separated; defaults to the booking owner emails),
//      and the same RESEND_* or SMTP_* settings the booking emails use.
// Test it by hand: Vercel dashboard → Settings → Cron Jobs → Run.

export const dynamic = "force-dynamic"

const TZ = "Asia/Manila"
const DEFAULT_RECIPIENTS = ["waynesdetailing2026@gmail.com", "luismiguelvalladolid007@gmail.com"]

type HubSpotRecord = { id: string; properties: Record<string, string | null> }

/** Start of the given Manila calendar day (offset in days from today), as a Date. */
function manilaDayStart(offsetDays: number) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(),
  )
  const start = new Date(`${today}T00:00:00+08:00`)
  start.setUTCDate(start.getUTCDate() + offsetDays)
  return start
}

async function hubspotSearch(
  objectType: "contacts" | "deals",
  propertyName: string,
  from: Date,
  to: Date,
  properties: string[],
): Promise<HubSpotRecord[]> {
  const token = process.env.HUBSPOT_ACCESS_TOKEN
  if (!token) throw new Error("HUBSPOT_ACCESS_TOKEN is not set")
  const results: HubSpotRecord[] = []
  let after: string | undefined
  for (let page = 0; page < 10; page++) {
    const res = await fetch(`https://api.hubapi.com/crm/v3/objects/${objectType}/search`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({
        filterGroups: [
          {
            filters: [
              { propertyName, operator: "GTE", value: String(from.getTime()) },
              { propertyName, operator: "LT", value: String(to.getTime()) },
            ],
          },
        ],
        sorts: [{ propertyName, direction: "ASCENDING" }],
        properties,
        limit: 100,
        ...(after ? { after } : {}),
      }),
    })
    if (!res.ok) throw new Error(`HubSpot ${objectType} search failed: ${res.status} ${await res.text()}`)
    const data = await res.json()
    results.push(...(data.results || []))
    after = data.paging?.next?.after
    if (!after) break
  }
  return results
}

const peso = (n: number) => `PHP ${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`
const esc = (s: string | null | undefined) =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)
const fmtTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" }) : ""
const fullName = (p: Record<string, string | null>) => [p.firstname, p.lastname].filter(Boolean).join(" ") || p.email || "—"

function countBy(items: HubSpotRecord[], key: string) {
  const counts: Record<string, number> = {}
  for (const item of items) {
    const k = item.properties[key] || "unknown"
    counts[k] = (counts[k] || 0) + 1
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])
}

const th = 'style="text-align:left;padding:6px 10px;border-bottom:2px solid #D4A843;font-size:13px"'
const td = 'style="padding:6px 10px;border-bottom:1px solid #eee;font-size:13px"'
function table(headers: string[], rows: string[][]) {
  if (rows.length === 0) return `<p style="color:#888;font-size:13px">None.</p>`
  return `<table style="border-collapse:collapse;width:100%;margin-bottom:8px"><tr>${headers
    .map((h) => `<th ${th}>${h}</th>`)
    .join("")}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td ${td}>${c}</td>`).join("")}</tr>`).join("")}</table>`
}

async function buildReport() {
  const yesterdayStart = manilaDayStart(-1)
  const todayStart = manilaDayStart(0)
  const tomorrowStart = manilaDayStart(1)

  const [leads, newDeals, todaysAppointments] = await Promise.all([
    hubspotSearch("contacts", "createdate", yesterdayStart, todayStart, [
      "firstname", "lastname", "email", "phone", "lead_source", "lead_campaign", "car_make", "car_model",
    ]),
    hubspotSearch("deals", "createdate", yesterdayStart, todayStart, [
      "dealname", "amount", "closedate", "lead_source", "customer_name",
    ]),
    hubspotSearch("deals", "closedate", todayStart, tomorrowStart, [
      "dealname", "amount", "closedate", "customer_name", "customer_phone", "car_make", "car_model",
    ]),
  ])

  const revenue = newDeals.reduce((sum, d) => sum + (Number(d.properties.amount) || 0), 0)
  const dayLabel = yesterdayStart.toLocaleDateString("en-US", { timeZone: TZ, weekday: "long", month: "long", day: "numeric" })
  const sourceRows = countBy(leads, "lead_source").map(([src, n]) => {
    const booked = newDeals.filter((d) => (d.properties.lead_source || "unknown") === src).length
    return [esc(src), String(n), String(booked)]
  })

  const subject = `Wayne's Detailing daily report — ${dayLabel}: ${leads.length} leads, ${newDeals.length} bookings, ${peso(revenue)}`

  const html = `<div style="font-family:Arial,sans-serif;max-width:640px;color:#111">
  <h2 style="margin:0 0 4px">Daily report</h2>
  <p style="margin:0 0 16px;color:#666">${esc(dayLabel)} (Manila time)</p>
  <table style="width:100%;margin-bottom:20px"><tr>
    <td style="padding:12px;background:#f6f1e3;border-radius:8px;text-align:center"><div style="font-size:24px;font-weight:bold">${leads.length}</div><div style="font-size:12px;color:#666">New leads</div></td>
    <td style="width:8px"></td>
    <td style="padding:12px;background:#f6f1e3;border-radius:8px;text-align:center"><div style="font-size:24px;font-weight:bold">${newDeals.length}</div><div style="font-size:12px;color:#666">Bookings made</div></td>
    <td style="width:8px"></td>
    <td style="padding:12px;background:#f6f1e3;border-radius:8px;text-align:center"><div style="font-size:24px;font-weight:bold">${peso(revenue)}</div><div style="font-size:12px;color:#666">Booked value</div></td>
  </tr></table>

  <h3 style="margin:16px 0 6px">Where leads came from</h3>
  ${table(["Source", "Leads", "Bookings"], sourceRows)}

  <h3 style="margin:16px 0 6px">Today's appointments (${todaysAppointments.length})</h3>
  ${table(
    ["Time", "Customer", "Phone", "Booking", "Amount"],
    todaysAppointments
      .sort((a, b) => String(a.properties.closedate).localeCompare(String(b.properties.closedate)))
      .map((d) => [
        fmtTime(d.properties.closedate),
        esc(d.properties.customer_name),
        esc(d.properties.customer_phone),
        esc(d.properties.dealname),
        peso(Number(d.properties.amount) || 0),
      ]),
  )}

  <h3 style="margin:16px 0 6px">Bookings made yesterday</h3>
  ${table(
    ["Booking", "Appointment", "Source", "Amount"],
    newDeals.map((d) => [
      esc(d.properties.dealname),
      d.properties.closedate
        ? new Date(d.properties.closedate).toLocaleString("en-US", { timeZone: TZ, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
        : "",
      esc(d.properties.lead_source || "unknown"),
      peso(Number(d.properties.amount) || 0),
    ]),
  )}

  <h3 style="margin:16px 0 6px">New leads yesterday</h3>
  ${table(
    ["Name", "Phone", "Car", "Source"],
    leads.map((c) => [
      esc(fullName(c.properties)),
      esc(c.properties.phone),
      esc([c.properties.car_make, c.properties.car_model].filter(Boolean).join(" ")),
      esc(c.properties.lead_source || "unknown"),
    ]),
  )}
  <p style="color:#999;font-size:11px;margin-top:20px">Sent automatically every morning from the website. Data from HubSpot.</p>
</div>`

  return { subject, html, counts: { leads: leads.length, bookings: newDeals.length, revenue, appointmentsToday: todaysAppointments.length } }
}

async function sendEmail(subject: string, html: string) {
  const to = (process.env.DAILY_REPORT_EMAILS || "")
    .split(",")
    .map((e) => e.trim())
    .filter(Boolean)
  const recipients = to.length > 0 ? to : DEFAULT_RECIPIENTS
  const { RESEND_API_KEY, RESEND_FROM_EMAIL, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env

  if (RESEND_API_KEY && RESEND_FROM_EMAIL) {
    const { error } = await new Resend(RESEND_API_KEY).emails.send({ from: RESEND_FROM_EMAIL, to: recipients, subject, html })
    if (error) throw new Error(`Resend failed: ${error.message}`)
    return { provider: "resend", recipients }
  }
  if (SMTP_HOST && SMTP_PORT && SMTP_USER && SMTP_PASS && SMTP_FROM) {
    const transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT),
      secure: Number(SMTP_PORT) === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    })
    await transporter.sendMail({ from: SMTP_FROM, to: recipients.join(", "), subject, html })
    return { provider: "smtp", recipients }
  }
  throw new Error("No email provider configured (RESEND_* or SMTP_*)")
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  const authorized = Boolean(secret) && request.headers.get("authorization") === `Bearer ${secret}`
  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const report = await buildReport()
    const sent = await sendEmail(report.subject, report.html)
    console.log("✓ Daily report sent:", sent, report.counts)
    return NextResponse.json({ ok: true, ...sent, ...report.counts })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Daily report failed"
    console.error("✗ Daily report failed:", message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
