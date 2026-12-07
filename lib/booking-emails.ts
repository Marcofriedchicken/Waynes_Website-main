// Emails for the down payment flow, in the same black/gold style as the
// existing booking emails. Signed "Wayne".

import {
  CANCELLATION_POLICY,
  CONFIRMATION_PROMISE,
  DEPOSIT_PERCENT,
  PAYMENT_METHODS,
} from "@/lib/deposit"

/** Everything about a booking that later steps need. Saved as JSON on the Airtable job. */
export type StoredBooking = {
  customerName: string
  customerEmail: string
  customerPhone: string
  serviceTitle: string
  serviceTitles: string[]
  addons: { name: string; price: number }[]
  vehicle: { make: string; model?: string; year?: string; type: string }
  appointmentDate: string
  appointmentTime: string
  appointmentStartIso: string | null
  slotLabel: string
  durationLabel: string
  overnight: boolean
  subtotalAmount: number
  discountAmount: number
  discountLabel: string
  totalAmount: number
  depositAmount: number
  referralCode?: string
  leadSource?: { source?: string; medium?: string; campaign?: string } | null
}

const LOGO_URL = "https://res.cloudinary.com/dbawywjzi/image/upload/f_auto,q_auto/w-logo_rsditi"

export const peso = (n: number) => `₱${Number(n || 0).toLocaleString("en-PH", { maximumFractionDigits: 2 })}`

export function escapeHtml(v: unknown) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)
}

export function siteUrl() {
  // Test (preview) deployments link to themselves; the live site to its own address
  if (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`
  const url = process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL || "https://waynesdetailing.vercel.app"
  return url.replace(/\/$/, "")
}

export function paymentLink(jobId: string, token: string) {
  return `${siteUrl()}/pay/${jobId}?t=${token}`
}

/** Owners' "Review payment" page (confirm or cancel with one tap). */
export function reviewLink(jobId: string, key: string) {
  return `${siteUrl()}/review/${jobId}?k=${key}`
}

const goldButton = (href: string, label: string) =>
  `<div style="text-align:center; margin:18px 0;"><a href="${href}" style="display:inline-block; background:#D4A843; color:#111111; font-weight:800; text-decoration:none; padding:14px 28px; border-radius:999px; letter-spacing:0.04em;">${label}</a></div>`

export function vehicleLine(b: StoredBooking) {
  return [b.vehicle.make, b.vehicle.model, b.vehicle.year].filter(Boolean).join(" ") + (b.vehicle.type ? ` (${b.vehicle.type})` : "")
}

function shell(eyebrow: string, heading: string, intro: string, body: string) {
  return `
  <div style="background:#050505; padding:28px 14px; font-family:Arial,Helvetica,sans-serif; color:#F3F4F6;">
    <div style="max-width:640px; margin:0 auto; border:1px solid #262626; border-radius:16px; overflow:hidden; background:#111111;">
      <div style="padding:24px; text-align:center; background:linear-gradient(135deg,#111111 0%,#151515 60%,#1c1c1c 100%); border-bottom:1px solid #2a2a2a;">
        <img src="${process.env.BUSINESS_LOGO_URL || LOGO_URL}" alt="Wayne's Detailing logo" style="height:72px; width:auto; display:block; margin:0 auto 8px;" />
        <div style="color:#ED0407; font-weight:800; font-size:18px; letter-spacing:0.14em;">WAYNE'S DETAILING</div>
        <div style="color:#F3F4F6; font-size:12px; letter-spacing:0.2em; margin-bottom:16px;">GET IT DONE</div>
        <p style="margin:0; color:#D4A843; font-size:12px; letter-spacing:0.12em; text-transform:uppercase; font-weight:700;">${eyebrow}</p>
        <h2 style="margin:8px 0 0; color:#FFFFFF; font-size:26px; line-height:1.25;">${heading}</h2>
        <p style="margin:8px 0 0; color:#D1D5DB; font-size:14px;">${intro}</p>
      </div>
      <div style="padding:20px;">
        ${body}
        <p style="margin:18px 0 0; color:#9CA3AF; font-size:13px; text-align:center;">Questions? Reply to this email or call <span style="color:#D4A843; font-weight:700;">0917-376-3348</span>.</p>
        <p style="margin:12px 0 0; color:#F3F4F6; font-size:14px; text-align:center;">See you soon,<br/><strong>Wayne</strong></p>
      </div>
    </div>
  </div>`
}

const row = (label: string, value: string) =>
  `<p style="margin:0 0 8px;"><strong style="color:#FFFFFF;">${label}:</strong> ${value}</p>`

function summaryBox(b: StoredBooking, extraRows = "") {
  return `
    <div style="border:1px solid #2F2F2F; border-radius:12px; padding:16px; background:#0F0F0F;">
      <p style="margin:0 0 8px; color:#D4A843; font-size:12px; letter-spacing:0.08em; text-transform:uppercase;">Booking Summary</p>
      ${row("Service", escapeHtml(b.serviceTitle))}
      ${b.addons.length ? row("Special services", escapeHtml(b.addons.map((a) => a.name).join(", "))) : ""}
      ${row("Vehicle", escapeHtml(vehicleLine(b)))}
      ${row("Schedule", escapeHtml(b.slotLabel))}
      ${row("Estimated time", escapeHtml(b.durationLabel))}
      ${b.overnight ? row("Pickup", "Next day (we'll contact you to confirm pickup time)") : ""}
      ${b.discountAmount > 0 ? row(escapeHtml(b.discountLabel), `-${peso(b.discountAmount)}`) : ""}
      ${row("Total", `<span style="color:#D4A843; font-weight:800;">${peso(b.totalAmount)}</span>`)}
      ${extraRows}
    </div>`
}

function summaryText(b: StoredBooking) {
  return [
    `Service: ${b.serviceTitle}`,
    b.addons.length ? `Special services: ${b.addons.map((a) => a.name).join(", ")}` : "",
    `Vehicle: ${vehicleLine(b)}`,
    `Schedule: ${b.slotLabel}`,
    `Estimated time: ${b.durationLabel}`,
    b.discountAmount > 0 ? `${b.discountLabel}: -${peso(b.discountAmount)}` : "",
    `Total: ${peso(b.totalAmount)}`,
  ]
    .filter(Boolean)
    .join("\n")
}

/** To the customer right after booking: pay the down payment to lock the slot. */
export function depositRequestEmail(b: StoredBooking, link: string, holdExpiresLabel: string) {
  const qrs = PAYMENT_METHODS.map(
    (m) => `
      <td style="padding:6px; vertical-align:top; width:50%; text-align:center;">
        <div style="background:#FFFFFF; border-radius:12px; padding:10px;">
          <img src="${siteUrl()}${m.qrImage}" alt="${escapeHtml(m.label)} QR code" style="width:100%; max-width:230px; height:auto; display:block; margin:0 auto;" />
        </div>
        <p style="margin:8px 0 0; color:#FFFFFF; font-weight:700;">${escapeHtml(m.label)}</p>
        <p style="margin:2px 0 0; color:#9CA3AF; font-size:12px;">${escapeHtml(m.accountName)}</p>
      </td>`,
  ).join("")
  const html = shell(
    "Almost done: down payment needed",
    `Lock in your slot, ${escapeHtml(b.customerName.split(" ")[0] || "there")}`,
    `Send a ${DEPOSIT_PERCENT}% down payment of <strong style="color:#D4A843;">${peso(b.depositAmount)}</strong> and enter the reference number by <strong>${escapeHtml(holdExpiresLabel)}</strong>. After that the slot is released.`,
    `
      ${summaryBox(
        b,
        `${row(`Down payment (${DEPOSIT_PERCENT}%)`, `<span style="color:#D4A843; font-weight:800;">${peso(b.depositAmount)}</span>`)}
         ${row("Balance to pay at the shop", peso(b.totalAmount - b.depositAmount))}`,
      )}
      <div style="text-align:center; margin:20px 0 8px;">
        <a href="${link}" style="display:inline-block; background:#D4A843; color:#111111; font-weight:800; text-decoration:none; padding:14px 28px; border-radius:999px; letter-spacing:0.04em;">ENTER YOUR PAYMENT REFERENCE →</a>
      </div>
      <p style="margin:16px 0 8px; color:#D4A843; font-size:12px; letter-spacing:0.08em; text-transform:uppercase; text-align:center;">Scan to pay</p>
      <table role="presentation" style="width:100%; border-collapse:collapse;"><tr>${qrs}</tr></table>
      <p style="margin:16px 0 0; color:#D1D5DB; font-size:13px;">${escapeHtml(CONFIRMATION_PROMISE)}</p>
      <p style="margin:8px 0 0; color:#9CA3AF; font-size:12px;">${escapeHtml(CANCELLATION_POLICY)}</p>`,
  )
  const text = [
    "WAYNE'S DETAILING",
    "",
    `Almost done! Send a ${DEPOSIT_PERCENT}% down payment of ${peso(b.depositAmount)} and enter your payment reference by ${holdExpiresLabel} to lock your slot. After that the slot is released.`,
    "",
    summaryText(b),
    `Down payment (${DEPOSIT_PERCENT}%): ${peso(b.depositAmount)}`,
    `Balance to pay at the shop: ${peso(b.totalAmount - b.depositAmount)}`,
    "",
    ...PAYMENT_METHODS.map((m) => `${m.label}: ${m.accountName} (${m.accountHint})`),
    "",
    `Enter your payment reference here: ${link}`,
    "",
    CONFIRMATION_PROMISE,
    CANCELLATION_POLICY,
    "",
    "See you soon,",
    "Wayne",
  ].join("\n")
  return { subject: `Pay ${peso(b.depositAmount)} to lock your slot - Wayne's Detailing`, html, text }
}

/** To the owners right after a down payment booking comes in. */
export function ownerPendingEmail(
  b: StoredBooking,
  jobNumber: string | number | null,
  holdExpiresLabel: string,
  review?: string,
) {
  const html = shell(
    "New booking · down payment pending",
    escapeHtml(b.serviceTitle),
    `${escapeHtml(b.customerName)} · ${escapeHtml(b.customerPhone)} · ${escapeHtml(b.customerEmail)}`,
    `${summaryBox(b, `${row("Down payment due", peso(b.depositAmount))}${jobNumber ? row("Job #", String(jobNumber)) : ""}`)}
     <p style="margin:12px 0 0; color:#D1D5DB; font-size:13px;">The slot is held until ${escapeHtml(holdExpiresLabel)}. You'll get a "Deposit to check" email when the customer sends their payment reference. Nothing to do yet.</p>
     ${review ? `<p style="margin:8px 0 0; font-size:13px;"><a href="${review}" style="color:#D4A843;">Open this booking</a> (to confirm a payment that came in another way, or cancel)</p>` : ""}`,
  )
  const text = `New booking, down payment pending.\n\n${b.customerName} · ${b.customerPhone} · ${b.customerEmail}\n\n${summaryText(b)}\nDown payment due: ${peso(b.depositAmount)}\n\nSlot held until ${holdExpiresLabel}.`
  return {
    subject: `New booking (down payment pending): ${b.serviceTitle} - ${b.customerName || b.customerPhone}`,
    html,
    text,
  }
}

/** To the owners when the customer has sent a payment reference. */
export function ownerDepositToCheckEmail(
  b: StoredBooking,
  info: {
    jobNumber?: string | number | null
    method: string
    reference: string
    payerName: string
    hasScreenshot: boolean
    review: string
  },
) {
  const html = shell(
    "Deposit to check",
    `${peso(b.depositAmount)} via ${escapeHtml(info.method)}`,
    `Job #${escapeHtml(info.jobNumber ?? "?")} · ${escapeHtml(b.customerName)} · ${escapeHtml(b.slotLabel)}`,
    `
      <div style="border:1px solid #D4A843; border-radius:12px; padding:16px; background:#1a1608;">
        ${row("Reference no.", `<span style="font-size:18px; color:#D4A843; font-weight:800;">${escapeHtml(info.reference)}</span>`)}
        ${row("Payer name", escapeHtml(info.payerName))}
        ${row("Method", escapeHtml(info.method))}
        ${row("Amount expected", peso(b.depositAmount))}
        ${row("Screenshot", info.hasScreenshot ? "Attached (see the review page)" : "None")}
      </div>
      <p style="margin:14px 0 0; color:#D1D5DB; font-size:13px;">
        1. Find this reference and amount in your ${escapeHtml(info.method)} app (don't go by a screenshot alone).<br/>
        2. Tap the button below, then <strong>"Payment found – confirm booking"</strong>. The customer gets their confirmation email automatically.<br/>
        We promised them a reply within 1 hour (7AM–7PM).
      </p>
      ${goldButton(info.review, "REVIEW PAYMENT →")}
      ${summaryBox(b)}`,
  )
  const text = `Deposit to check: ${peso(b.depositAmount)} via ${info.method}\nReference: ${info.reference}\nPayer name: ${info.payerName}\nJob #${info.jobNumber ?? "?"} · ${b.customerName} · ${b.slotLabel}\n\nCheck it in your ${info.method} app, then confirm or cancel here: ${info.review}`
  return { subject: `Deposit to check: ${peso(b.depositAmount)} · ${info.reference} · ${b.customerName}`, html, text }
}

/** To the customer once staff set the job to Booked. */
export function bookingConfirmedEmail(b: StoredBooking, depositPaid: number) {
  const balance = Math.max(b.totalAmount - depositPaid, 0)
  const html = shell(
    "Booking Confirmed",
    `Thank you, ${escapeHtml(b.customerName || "there")}.`,
    "We've received your down payment. Your appointment is locked in.",
    `${summaryBox(
      b,
      `${row("Down payment received", `<span style="color:#34D399; font-weight:800;">${peso(depositPaid)}</span>`)}
       ${row("Balance to pay at the shop", `<span style="color:#D4A843; font-weight:800;">${peso(balance)}</span>`)}`,
    )}
    <p style="margin:14px 0 0; color:#9CA3AF; font-size:12px;">${escapeHtml(CANCELLATION_POLICY)}</p>
    <p style="margin:8px 0 0; color:#9CA3AF; font-size:12px;">Shop: 201 Mercedes Ave, San Miguel, Pasig · Open 7AM–7PM daily.</p>`,
  )
  const text = `WAYNE'S DETAILING\n\nBOOKING CONFIRMED\n\nThank you, ${b.customerName || "there"}. We've received your down payment. Your appointment is locked in.\n\n${summaryText(b)}\nDown payment received: ${peso(depositPaid)}\nBalance to pay at the shop: ${peso(balance)}\n\n${CANCELLATION_POLICY}\nShop: 201 Mercedes Ave, San Miguel, Pasig · Open 7AM–7PM daily.\n\nSee you soon,\nWayne`
  return { subject: "Booking Confirmed - Wayne's Detailing", html, text }
}

/** Manila time like "2:45 PM, Dec 7". */
export function manilaShortLabel(iso: string) {
  const d = new Date(iso)
  const time = d.toLocaleTimeString("en-US", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit" })
  const date = d.toLocaleDateString("en-US", { timeZone: "Asia/Manila", month: "short", day: "numeric" })
  return `${time}, ${date}`
}
