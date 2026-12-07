// Sends one email with Resend, falling back to SMTP. Same providers and env
// variables as /api/bookings. Never throws: returns which provider worked, or null.

import nodemailer from "nodemailer"
import { Resend } from "resend"

export type MailInput = {
  to: string | string[]
  subject: string
  html: string
  text: string
  replyTo?: string
}

export const FALLBACK_OWNER_EMAIL = "waynesdetailing2026@gmail.com"
// Everyone here gets the "New booking" / "Deposit to check" alerts
const EXTRA_NOTIFY_EMAILS = ["luismiguelvalladolid007@gmail.com"]

export function ownerEmails() {
  const { BOOKING_OWNER_EMAIL, BOOKING_OWNER_EMAIL_ADDRESS } = process.env
  return Array.from(
    new Set(
      [BOOKING_OWNER_EMAIL || BOOKING_OWNER_EMAIL_ADDRESS || FALLBACK_OWNER_EMAIL, ...EXTRA_NOTIFY_EMAILS]
        .flatMap((e) => (e || "").split(","))
        .map((e) => e.trim())
        .filter(Boolean),
    ),
  )
}

export async function sendMail(mail: MailInput): Promise<"resend" | "smtp" | null> {
  const { RESEND_API_KEY, RESEND_FROM_EMAIL, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env
  const to = Array.isArray(mail.to) ? mail.to : [mail.to]
  if (to.length === 0) return null

  if (RESEND_API_KEY && RESEND_FROM_EMAIL) {
    try {
      const result = await new Resend(RESEND_API_KEY).emails.send({
        from: RESEND_FROM_EMAIL,
        to,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        ...(mail.replyTo ? { replyTo: mail.replyTo } : {}),
      })
      if (!result.error) return "resend"
      console.error("✗ Resend failed:", result.error)
    } catch (err) {
      console.error("✗ Resend failed:", err instanceof Error ? err.message : err)
    }
  }

  if (SMTP_HOST && SMTP_PORT && SMTP_USER && SMTP_PASS && SMTP_FROM) {
    try {
      const transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT),
        secure: Number(SMTP_PORT) === 465,
        auth: { user: SMTP_USER, pass: SMTP_PASS },
      })
      await transporter.sendMail({
        from: SMTP_FROM,
        to: to.join(", "),
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        ...(mail.replyTo ? { replyTo: mail.replyTo } : {}),
      })
      return "smtp"
    } catch (err) {
      console.error("✗ SMTP failed:", err instanceof Error ? err.message : err)
    }
  }

  console.warn("⚠ No email provider configured or all failed")
  return null
}
