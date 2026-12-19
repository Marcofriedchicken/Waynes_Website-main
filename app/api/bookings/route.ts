import { NextResponse } from "next/server"
import nodemailer from "nodemailer"
import { Resend } from "resend"
import { getCalendarClient, getCalendarId } from "@/lib/google-calendar"
import { syncBookingToHubSpot } from "@/lib/hubspot"
import { findPpfByTitle, manilaToday, ppfPrice, PPF_DROPOFF_TIME, PPF_DROPOFF_WINDOW, PPF_DURATION_LABEL, PPF_DURATION_MINUTES, PPF_SIZES } from "@/lib/ppf"
import { VEHICLE_SIZE_LABELS } from "@/lib/services.config"
import { addAirtableBooking, airtableSourceLabel, checkPartnerCode } from "@/lib/airtable"
import { normalizeReferralCode, partnerCodeDiscount, PARTNER_CODE_DISCOUNT_PERCENT } from "@/lib/referral-code"
import {
  appendBookingToSheet,
  generateBookingId,
  formatAddons,
  formatVehicle,
  formatAppointmentDate,
  formatAppointmentTime,
  getSheetId,
} from "@/lib/google-sheets"
import { bookingNeedsDeposit, depositAmount, depositsApplyTo, HOLD_MINUTES } from "@/lib/deposit"
import { PENDING_PREFIX, holdProperties, isExpiredHold, patchCalendarEvent, paymentToken, deleteCalendarEvent } from "@/lib/booking-hold"
import { sendMail, ownerEmails as getOwnerEmails } from "@/lib/mailer"
import {
  depositRequestEmail,
  ownerPendingEmail,
  manilaShortLabel,
  paymentLink,
  reviewLink,
  type StoredBooking,
} from "@/lib/booking-emails"
import { reviewToken } from "@/lib/booking-actions"
import { getAirtableJob, airtableConfigured } from "@/lib/airtable"

const defaultLogoUrl = "https://res.cloudinary.com/dbawywjzi/image/upload/f_auto,q_auto/w-logo_rsditi"

type Addon = {
  name: string
  price: number
}

type BookingPayload = {
  customerName: string
  customerEmail: string
  customerPhone: string
  serviceTitle: string
  // When the customer picks several services
  serviceTitles?: string[]
  serviceBasePrice: number
  vehicle: {
    make: string
    model?: string
    year?: string
    type: string
  }
  addons: Addon[]
  appointmentDate: string
  appointmentTime: string
  totalAmount: number
  overnight?: boolean
  // Set when the time was booked through the Calendly embed
  calendlyEventUri?: string
  calendlyInviteeUri?: string
  appointmentStartIso?: string | null
  // Where the customer came from (QR code, Facebook, ...), see lib/lead-source.ts
  leadSource?: { source?: string; medium?: string; campaign?: string } | null
  // Partner / referral code typed on step 2, e.g. TEN8NINE (see lib/referral-code.ts)
  referralCode?: string
}

const currency = (value: number) => `PHP ${value.toLocaleString()}`

function formatSlot(date: string, time: string) {
  const slotsDate = new Date(`${date}T${time}:00+08:00`)
  const formattedDate = slotsDate.toLocaleString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Manila",
  })
  return formattedDate
}

function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  if (hours === 0) return `${remainingMinutes} mins`
  if (remainingMinutes === 0) return `${hours} hr${hours > 1 ? "s" : ""}`
  return `${hours} hr${hours > 1 ? "s" : ""} ${remainingMinutes} mins`
}

const SERVICE_DURATIONS: Record<string, number> = {
  "Essential Wash": 35,
  "Premium Wash": 60,
  "Bronze Pack": 60,
  "Silver Pack": 80,
  "Gold Pack": 105,
  "Elite Detail": 105,
  "Paint Correction": 120,
  "Ceramic Coating 3yr": 480,
  "Ceramic Coating 5yr": 480,
  "Diamond Graphene Ceramic": 480,
  "Titanium Graphene Ceramic": 480,
  // Names used before Dec 2026, kept for existing bookings
  "Diamond Ceramic": 480,
  "Titanium Ceramic Shield": 480,
}

// Ceramic services are matched to their price by slug, so the old and new names both work
const CERAMIC_SERVICE_SLUGS: Record<string, string> = {
  "Diamond Graphene Ceramic": "ceramic-coating-3yr",
  "Titanium Graphene Ceramic": "ceramic-coating-5yr",
  "Diamond Ceramic": "ceramic-coating-3yr",
  "Titanium Ceramic Shield": "ceramic-coating-5yr",
}

const ADDON_DURATIONS: Record<string, number> = {
  "Headlight Restoration": 120,
  "Engine Bay Cleaning": 30,
  "Back to Zero Sanitation": 5,
  "Water Spot Treatment": 10,
  "Interior Refresh": 30,
  "Deluxe Interior Detail": 30,
  "Interior Detail": 240,
  "Car Ceramic Booster": 180,
  "Ceramic Coat": 480,
  "Free Paint Check": 10,
}

function normalizeAddonName(addonName: string) {
  return addonName.split("(")[0].trim()
}

function getServiceDuration(serviceTitle: string): number {
  if (findPpfByTitle(serviceTitle)) return PPF_DURATION_MINUTES
  return SERVICE_DURATIONS[serviceTitle] || 60
}

function getAddonDuration(addonName: string): number {
  const normalized = normalizeAddonName(addonName)
  return ADDON_DURATIONS[normalized] || 0
}

async function calculateRealPrices(
  serviceTitles: string[],
  vehicleType: string,
  addonNames: string[]
) {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
    const res = await fetch(`${baseUrl}/api/pricing`, { cache: "no-store" })
    const pricingData = await res.json()

    // Sum the price of every picked service for this vehicle type
    let servicePrice = 0
    for (const serviceTitle of serviceTitles) {
      const service = pricingData.services.find(
        (s: any) => s.name === serviceTitle || s.slug === CERAMIC_SERVICE_SLUGS[serviceTitle]
      )
      if (!service) {
        throw new Error(`Service not found: ${serviceTitle}`)
      }
      const servicePricing = service.prices[vehicleType]
      if (!servicePricing) {
        throw new Error(`Vehicle type not found for service: ${vehicleType}`)
      }
      servicePrice += servicePricing.effective_price
    }

    // Get addon prices
    let totalAddonPrice = 0
    for (const addonName of addonNames) {
      const addon =
        pricingData.addOns.find((a: any) => a.name === addonName) ||
        (pricingData.shopItems || []).find((i: any) => i.name === addonName)
      if (addon) {
        // Add-ons are priced by vehicle size; merch has one price
        totalAddonPrice += addon.prices?.[vehicleType]?.effective_price ?? addon.effective_price
      }
    }

    return {
      servicePrice,
      totalAddonPrice,
      totalAmount: servicePrice + totalAddonPrice,
    }
  } catch (err) {
    console.error("Error calculating real prices:", err)
    // Fall back to client values if pricing fails
    return null
  }
}

/** PPF price: the admin pricing page's price when set, otherwise the one in lib/ppf.ts. */
async function calculatePpfPrice(
  ppf: NonNullable<ReturnType<typeof findPpfByTitle>>,
  size: (typeof PPF_SIZES)[number]["size"],
) {
  let pricedServices: any[] | null = null
  try {
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
    const res = await fetch(`${baseUrl}/api/pricing`, { cache: "no-store" })
    if (res.ok) pricedServices = (await res.json()).services
  } catch (err) {
    console.error("PPF price lookup failed, using the default price:", err)
  }
  const price = ppfPrice(ppf, size, pricedServices)
  return { servicePrice: price, totalAddonPrice: 0, totalAmount: price }
}

function overlaps(startA: string, endA: string, startB: string, endB: string) {
  return startA < endB && endA > startB
}

async function syncToHubSpot(payload: BookingPayload, totalAmount = payload.totalAmount, discountAmount = 0) {
  const appointmentStartIso =
    payload.appointmentStartIso ||
    (payload.appointmentDate && payload.appointmentTime
      ? new Date(`${payload.appointmentDate}T${payload.appointmentTime}:00+08:00`).toISOString()
      : null)
  const services = payload.serviceTitles ?? (payload.serviceTitle ? [payload.serviceTitle] : [])
  await Promise.all([
    syncBookingToHubSpot({ ...payload, totalAmount, appointmentStartIso }),
    addAirtableBooking({
      customerName: payload.customerName,
      customerEmail: payload.customerEmail,
      customerPhone: payload.customerPhone,
      services,
      addons: (payload.addons || []).map((a) => a.name.split("(")[0].trim()),
      totalAmount,
      vehicle: payload.vehicle,
      appointmentStartIso,
      leadSource: payload.leadSource,
      referralCode: payload.referralCode,
      discountAmount,
    }),
  ])
}

const CALENDLY_EVENT_PREFIX = "https://api.calendly.com/scheduled_events/"

/**
 * Looks up the booked time from Calendly. Needs CALENDLY_API_TOKEN
 * (a Calendly personal access token). Returns null if not configured.
 */
async function resolveCalendlyEvent(eventUri: string) {
  const token = process.env.CALENDLY_API_TOKEN
  if (!token || !eventUri.startsWith(CALENDLY_EVENT_PREFIX)) return null
  try {
    const res = await fetch(eventUri, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
    if (!res.ok) {
      console.error("✗ Calendly event lookup failed:", res.status)
      return null
    }
    const data = await res.json()
    const startIso: string | undefined = data?.resource?.start_time
    if (!startIso) return null
    const start = new Date(startIso)
    const date = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Manila",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(start)
    const time = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Manila",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(start)
    return { date, time, startIso }
  } catch (err) {
    console.error("✗ Calendly event lookup failed:", err)
    return null
  }
}

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as BookingPayload
    payload.referralCode = normalizeReferralCode(payload.referralCode)
    // Check the code again on the server: the form only lets valid codes through,
    // but a request could skip the form. An unknown code is dropped so no partner
    // gets credit for it; if Airtable can't be reached the code is kept as typed.
    // The 5% partner discount is only given when the code was confirmed in Airtable.
    let referralCodeConfirmed = false
    if (payload.referralCode) {
      const codeStatus = (await checkPartnerCode(payload.referralCode)).status
      if (codeStatus === "invalid") {
        console.warn(`⚠ Booking used unknown referral code ${payload.referralCode}; dropped`)
        payload.referralCode = ""
      }
      referralCodeConfirmed = codeStatus === "valid"
    }
    payload.addons = Array.isArray(payload.addons) ? payload.addons : []
    const isCalendlyBooking = Boolean(payload.calendlyEventUri)

    if (isCalendlyBooking) {
      // Never trust a date/time sent by the browser for Calendly bookings;
      // only use what Calendly itself reports.
      payload.appointmentDate = ""
      payload.appointmentTime = ""
      payload.appointmentStartIso = null
      const calendlyEvent = await resolveCalendlyEvent(payload.calendlyEventUri!)
      if (calendlyEvent) {
        payload.appointmentDate = calendlyEvent.date
        payload.appointmentTime = calendlyEvent.time
        payload.appointmentStartIso = calendlyEvent.startIso
      } else {
        console.warn("⚠ CALENDLY_API_TOKEN not set or lookup failed - booking saved without a time")
      }
    }

    const hasSchedule = Boolean(payload.appointmentDate && payload.appointmentTime)

    if (
      !payload.customerEmail ||
      !payload.customerPhone ||
      !payload.serviceTitle ||
      (!isCalendlyBooking && !hasSchedule)
    ) {
      return NextResponse.json({ error: "Missing required booking fields." }, { status: 400 })
    }

    // Calculate real prices server-side
    const addonNames = payload.addons.map((a) => a.name)
    // An empty serviceTitles list means an add-ons-only booking
    const serviceTitles = Array.isArray(payload.serviceTitles) ? payload.serviceTitles : [payload.serviceTitle]
    if (serviceTitles.length === 0 && payload.addons.length === 0) {
      return NextResponse.json({ error: "Pick at least one service or add-on." }, { status: 400 })
    }
    // PPF has its own rules (lib/ppf.ts), checked here too so a request can't skip the form
    const ppf = serviceTitles.map(findPpfByTitle).find(Boolean)
    const ppfSize = PPF_SIZES.find((s) => payload.vehicle?.type?.startsWith(s.size))?.size
    if (ppf) {
      if (serviceTitles.length !== 1 || payload.addons.length > 0) {
        return NextResponse.json({ error: "PPF packages are booked on their own, without add-ons." }, { status: 400 })
      }
      if (!ppfSize) {
        return NextResponse.json({ error: "Please pick your vehicle size." }, { status: 400 })
      }
      if (isCalendlyBooking || payload.appointmentTime !== PPF_DROPOFF_TIME || payload.appointmentDate <= manilaToday()) {
        return NextResponse.json({ error: "PPF can't be booked for the same day. Please pick another date." }, { status: 400 })
      }
      payload.serviceTitle = ppf.title
    }
    const calculatedPrices = ppf
      ? await calculatePpfPrice(ppf, ppfSize!)
      : await calculateRealPrices(serviceTitles, payload.vehicle.type, addonNames)

    // Use calculated prices if available, otherwise use payload values (with warning)
    let finalServicePrice = payload.serviceBasePrice
    let finalTotalAmount = payload.totalAmount

    if (calculatedPrices) {
      finalServicePrice = calculatedPrices.servicePrice
      finalTotalAmount = calculatedPrices.totalAmount
    } else {
      console.warn(
        `Could not calculate real prices, using client values for booking: ${payload.serviceTitle}`
      )
    }

    // Partner-code discount, worked out here so the browser can't change it.
    // When prices came from the browser (pricing lookup failed), its total may already
    // have the discount taken off, so the discount is only applied to server prices.
    const subtotalAmount = finalTotalAmount
    const discountAmount =
      referralCodeConfirmed && calculatedPrices && !ppf ? partnerCodeDiscount(subtotalAmount) : 0
    finalTotalAmount = subtotalAmount - discountAmount
    const discountLabel = `Partner discount (${PARTNER_CODE_DISCOUNT_PERCENT}%, code ${payload.referralCode})`

    // Bookings with a promo pack, paint correction, ceramic, Interior Detail or
    // Car Ceramic Booster need a 30% down payment before they're confirmed (lib/deposit.ts).
    // Calendly bookings can't hold a slot here, so they keep the old instant flow.
    const depositRequired =
      !isCalendlyBooking &&
      airtableConfigured() &&
      depositsApplyTo(payload.customerEmail) &&
      bookingNeedsDeposit(serviceTitles, addonNames)
    const depositDue = depositRequired ? depositAmount(finalTotalAmount) : 0
    const holdExpiresIso = new Date(Date.now() + HOLD_MINUTES * 60 * 1000).toISOString()
    const {
      SMTP_HOST,
      SMTP_PORT,
      SMTP_USER,
      SMTP_PASS,
      SMTP_FROM,
      BOOKING_OWNER_EMAIL,
      BOOKING_OWNER_EMAIL_ADDRESS,
      RESEND_API_KEY,
      RESEND_FROM_EMAIL,
      BUSINESS_LOGO_URL,
      NEXT_PUBLIC_SITE_URL,
      SITE_URL,
    } = process.env
    const FALLBACK_OWNER_EMAIL = "waynesdetailing2026@gmail.com"

    const addonsText =
      payload.addons.length > 0
        ? payload.addons.map((addon) => `- ${addon.name} (${currency(addon.price)})`).join("\n")
        : "None"

    const slotLabel = hasSchedule
      ? ppf
        ? `${formatAppointmentDate(payload.appointmentDate)}, drop-off ${PPF_DROPOFF_WINDOW}`
        : formatSlot(payload.appointmentDate, payload.appointmentTime)
      : "Booked via Calendly (see your Calendly confirmation)"
    const sheetDate = hasSchedule ? formatAppointmentDate(payload.appointmentDate) : "Via Calendly"
    const sheetTime = hasSchedule ? formatAppointmentTime(payload.appointmentTime) : "Via Calendly"
    const serviceDuration = serviceTitles.reduce((sum, title) => sum + getServiceDuration(title), 0)
    const addOnDuration = payload.addons
      .map((addon) => getAddonDuration(addon.name))
      .reduce((sum, minutes) => sum + minutes, 0)
    const totalDurationMinutes = serviceDuration + addOnDuration
    const durationLabel = ppf ? PPF_DURATION_LABEL : formatDuration(totalDurationMinutes)

    // Prices depend on this, so it's shown in every email, e.g. "Medium (APV/AUV)".
    // Only known sizes are shown, never free text from the request.
    const vehicleType = payload.vehicle.type || ""
    const ppfSizeRow = PPF_SIZES.find((s) => s.size === ppfSize)
    const vehicleSizeLabel = ppf && ppfSizeRow
      ? `${ppfSizeRow.size} (${ppfSizeRow.vehicles})`
      : VEHICLE_SIZE_LABELS[vehicleType]
        ? `${VEHICLE_SIZE_LABELS[vehicleType]} (${vehicleType})`
        : "N/A"

    const bookingText = [
      `Customer Name: ${payload.customerName || "N/A"}`,
      `Customer Email: ${payload.customerEmail}`,
      `Customer Phone: ${payload.customerPhone}`,
      "",
      `Vehicle: ${payload.vehicle.make} ${payload.vehicle.model || ""}`.trim(),
      `Year: ${payload.vehicle.year || "N/A"}`,
      `Vehicle size: ${vehicleSizeLabel}`,
      `Service: ${payload.serviceTitle}`,
      ppf ? null : `Special services:\n${addonsText}`,
      `Schedule: ${slotLabel}`,
      `Estimated Duration: ${durationLabel}`,
      payload.overnight ? `Overnight booking: Vehicle ready next day.` : null,
      discountAmount > 0 ? `Subtotal: ${currency(subtotalAmount)}` : null,
      discountAmount > 0 ? `${discountLabel}: -${currency(discountAmount)}` : null,
      `Total Amount: ${currency(finalTotalAmount)}`,
    ]
      .filter((line) => line !== null)
      .join("\n")

    const discountHtml =
      discountAmount > 0
        ? `<p style="margin:0 0 8px;"><strong style="color:#FFFFFF;">Subtotal:</strong> ${currency(subtotalAmount)}</p>
              <p style="margin:0 0 8px; color:#34D399;"><strong>${discountLabel}:</strong> -${currency(discountAmount)}</p>`
        : ""

    const resolvedLogoUrl = BUSINESS_LOGO_URL || defaultLogoUrl
    const logoHtml = `
      <div style="display:inline-block; text-align:center; margin:0 auto 12px;">
        <img src="${resolvedLogoUrl}" alt="Wayne's Detailing logo" style="height:72px; width:auto; display:block; margin:0 auto 8px;" />
        <div style="font-family:Arial,Helvetica,sans-serif; color:#ED0407; font-weight:800; font-size:18px; letter-spacing:0.14em; text-transform:uppercase;">WAYNE'S DETAILING</div>
        <div style="font-family:Arial,Helvetica,sans-serif; color:#F3F4F6; font-size:12px; letter-spacing:0.2em;">GET IT DONE</div>
      </div>
    `

    const emailShellStart = `
      <div style="background:#050505; padding:28px 14px; font-family:Arial,Helvetica,sans-serif; color:#F3F4F6;">
        <div style="max-width:640px; margin:0 auto; border:1px solid #262626; border-radius:16px; overflow:hidden; background:#111111;">
          <div style="padding:24px; text-align:center; background:linear-gradient(135deg,#111111 0%,#151515 60%,#1c1c1c 100%); border-bottom:1px solid #2a2a2a;">
            ${logoHtml}
    `

    const emailShellEnd = `
            <p style="margin:18px 0 0; color:#9CA3AF; font-size:13px;">Questions? Reply to this email or call <span style="color:#D4A843; font-weight:700;">0917-376-3348</span>.</p>
          </div>
        </div>
      </div>
    `

    const customerHtml = `
      ${emailShellStart}
            <p style="margin:0; color:#D4A843; font-size:12px; letter-spacing:0.12em; text-transform:uppercase; font-weight:700;">Booking Confirmed</p>
            <h2 style="margin:8px 0 0; color:#FFFFFF; font-size:28px; line-height:1.2;">Thank you, ${payload.customerName || "there"}.</h2>
            <p style="margin:8px 0 0; color:#D1D5DB; font-size:14px;">Your appointment has been successfully scheduled.</p>
          </div>
          <div style="padding:20px;">
            <div style="border:1px solid #2F2F2F; border-radius:12px; padding:16px; background:#0F0F0F;">
              <p style="margin:0 0 8px; color:#D4A843; font-size:12px; letter-spacing:0.08em; text-transform:uppercase;">Booking Summary</p>
              <p style="margin:0 0 8px;"><strong style="color:#FFFFFF;">Vehicle:</strong> ${payload.vehicle.make} ${payload.vehicle.model || ""}</p>
              <p style="margin:0 0 8px;"><strong style="color:#FFFFFF;">Year:</strong> ${payload.vehicle.year || "N/A"}</p>
              <p style="margin:0 0 8px;"><strong style="color:#FFFFFF;">Vehicle size:</strong> ${vehicleSizeLabel}</p>
              <p style="margin:0 0 8px;"><strong style="color:#FFFFFF;">Service:</strong> ${payload.serviceTitle}</p>
              ${ppf ? "" : `<p style="margin:0 0 8px;"><strong style="color:#FFFFFF;">Special services:</strong> ${payload.addons.length > 0 ? "" : "None"}</p>`}
              ${payload.addons.length > 0 ? `<p style="margin:0 0 8px; white-space:pre-line; color:#FFFFFF;">${addonsText}</p>` : ""}
              <p style="margin:0 0 8px;"><strong style="color:#FFFFFF;">Schedule:</strong> ${slotLabel}</p>
              <p style="margin:0 0 8px;"><strong style="color:#FFFFFF;">Estimated Time:</strong> ${durationLabel}</p>
              ${payload.overnight ? `<div style="margin:8px 0; padding:10px; border-radius:8px; background:#FFF8E1; color:#6B4A00;">Your vehicle will be ready for pickup the following day. Our team will contact you to confirm your pickup time.</div>` : ""}
              ${discountHtml}
              <p style="margin:0; color:#D4A843; font-size:18px; font-weight:800;"><strong>Total:</strong> ${currency(finalTotalAmount)}</p>
            </div>
      ${emailShellEnd}
    `

    // Where the customer came from, e.g. "QR code (qr / flyer / december_promo)".
    // Tag values come from the link, so they're escaped before going into the email.
    const escapeHtml = (v: string) =>
      v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)
    const sourceTag = [payload.leadSource?.source, payload.leadSource?.medium, payload.leadSource?.campaign]
      .filter(Boolean)
      .map((v) => String(v).slice(0, 60))
      .join(" / ")
    const sourceLabel = payload.leadSource?.source ? airtableSourceLabel(payload.leadSource) : "Unknown"
    const sourceLine = sourceTag ? `${sourceLabel} (${sourceTag})` : sourceLabel

    const ownerHtml = `
      ${emailShellStart}
            <p style="margin:0; color:#D4A843; font-size:12px; letter-spacing:0.12em; text-transform:uppercase; font-weight:700;">New Booking Alert</p>
            <h2 style="margin:8px 0 0; color:#FFFFFF; font-size:28px; line-height:1.2;">${payload.serviceTitle}</h2>
            <p style="margin:8px 0 0; color:#D1D5DB; font-size:14px;">Customer: ${payload.customerName || "N/A"} · ${payload.customerPhone} · ${payload.customerEmail}</p>
            <p style="margin:8px 0 0; color:#D4A843; font-size:14px; font-weight:700;">Lead source: ${escapeHtml(sourceLine)}</p>
          </div>
          <div style="padding:20px;">
            <div style="border:1px solid #2F2F2F; border-radius:12px; padding:16px; background:#0F0F0F;">
              <p style="margin:0 0 8px;"><strong style="color:#FFFFFF;">Lead source:</strong> ${escapeHtml(sourceLine)}</p>
              ${payload.referralCode ? `<p style="margin:0 0 8px;"><strong style="color:#FFFFFF;">Referral code:</strong> ${payload.referralCode}</p>` : ""}
              <p style="margin:0 0 8px;"><strong style="color:#FFFFFF;">Vehicle:</strong> ${payload.vehicle.make} ${payload.vehicle.model || ""}</p>
              <p style="margin:0 0 8px;"><strong style="color:#FFFFFF;">Year:</strong> ${payload.vehicle.year || "N/A"}</p>
              <p style="margin:0 0 8px;"><strong style="color:#FFFFFF;">Vehicle size:</strong> ${vehicleSizeLabel}</p>
              <p style="margin:0 0 8px;"><strong style="color:#FFFFFF;">Service:</strong> ${payload.serviceTitle}</p>
              ${ppf ? "" : `<p style="margin:0 0 8px;"><strong style="color:#FFFFFF;">Special services:</strong> ${payload.addons.length > 0 ? "" : "None"}</p>`}
              ${payload.addons.length > 0 ? `<p style="margin:0 0 8px; white-space:pre-line; color:#FFFFFF;">${addonsText}</p>` : ""}
              <p style="margin:0 0 8px;"><strong style="color:#FFFFFF;">Schedule:</strong> ${slotLabel}</p>
              <p style="margin:0 0 8px;"><strong style="color:#FFFFFF;">Estimated Time:</strong> ${durationLabel}</p>
              ${payload.overnight ? `<div style="margin:8px 0; padding:10px; border-radius:8px; background:#FFF8E1; color:#6B4A00;">Overnight booking — vehicle will be ready next day.</div>` : ""}
              ${discountHtml}
              <p style="margin:0; color:#D4A843; font-size:18px; font-weight:800;"><strong>Total:</strong> ${currency(finalTotalAmount)}</p>
            </div>
      ${emailShellEnd}
    `

    // Calendly already puts the appointment on the calendar it's connected to,
    // so we only create our own Google Calendar event for non-Calendly bookings.
    const hasGoogleConfig =
      !isCalendlyBooking &&
      Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_CLIENT_EMAIL) &&
      Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY) &&
      Boolean(process.env.GOOGLE_CALENDAR_ID)

    let eventLink: string | null = null
    let calendarEventId: string | null = null
    if (hasGoogleConfig) {
      try {
        const calendarId = getCalendarId()
        const calendar = getCalendarClient()
        const [startHourStr, startMinuteStr] = payload.appointmentTime.split(":")
        const startHour = Number(startHourStr)
        const startMinute = Number(startMinuteStr)

        const startDateTime = `${payload.appointmentDate}T${String(startHour).padStart(2, "0")}:${String(startMinute).padStart(2, "0")}:00+08:00`

        const [year, month, day] = payload.appointmentDate.split("-").map(Number)
        const appointmentDateObj = new Date(year, month - 1, day)
        const endTotalMinutes = startHour * 60 + startMinute + totalDurationMinutes
        const endDayOffset = Math.floor(endTotalMinutes / 1440)
        const endMinuteOfDay = endTotalMinutes % 1440
        const endHour = Math.floor(endMinuteOfDay / 60)
        const endMinute = endMinuteOfDay % 60

        appointmentDateObj.setDate(appointmentDateObj.getDate() + endDayOffset)
        const endDate = `${appointmentDateObj.getFullYear()}-${String(appointmentDateObj.getMonth() + 1).padStart(2, "0")}-${String(appointmentDateObj.getDate()).padStart(2, "0")}`
        const endDateTime = `${endDate}T${String(endHour).padStart(2, "0")}:${String(endMinute).padStart(2, "0")}:00+08:00`

        const dayStart = `${payload.appointmentDate}T00:00:00+08:00`
        const dayEnd = `${payload.appointmentDate}T23:59:59+08:00`
        const eventsResponse = await calendar.events.list({
          calendarId,
          timeMin: dayStart,
          timeMax: dayEnd,
          singleEvents: true,
          orderBy: 'startTime',
        })
        // Slots held for an unpaid down payment that ran out don't count
        const events = (eventsResponse.data.items || []).filter((event) => !isExpiredHold(event))

        const requestedHours = Math.ceil(totalDurationMinutes / 60)
        let isAvailable = true
        const appointmentStartHour = Number(payload.appointmentTime.split(":")[0])

        for (let hour = 0; hour < requestedHours; hour++) {
          const slotStartHour = appointmentStartHour + hour
          const slotStart = `${payload.appointmentDate}T${String(slotStartHour).padStart(2, "0")}:00:00+08:00`
          const slotEnd = `${payload.appointmentDate}T${String(slotStartHour + 1).padStart(2, "0")}:00:00+08:00`

          const overlappingEvents = events.filter((event) => {
            if (!event.start?.dateTime || !event.end?.dateTime) return false
            return slotStart < event.end.dateTime && slotEnd > event.start.dateTime
          })

          if (overlappingEvents.length >= 4) {
            isAvailable = false
            break
          }
        }

        if (!isAvailable) {
          return NextResponse.json({ error: "Selected time slot is not available for the full service duration." }, { status: 400 })
        }

        const event = await calendar.events.insert({
          calendarId,
          requestBody: {
            summary: `${depositRequired ? PENDING_PREFIX : ""}${payload.serviceTitle} - ${payload.customerName}`,
            description: depositRequired
              ? `${bookingText}\nDown payment due: ${currency(depositDue)} (waiting for payment)`
              : bookingText,
            ...(depositRequired ? { extendedProperties: holdProperties(holdExpiresIso) } : {}),
            start: {
              dateTime: startDateTime,
              timeZone: "Asia/Manila",
            },
            end: {
              dateTime: endDateTime,
              timeZone: "Asia/Manila",
            },
          },
        })
        eventLink = event.data.htmlLink || null
        calendarEventId = event.data.id || null
        console.log("✓ Google Calendar event created:", eventLink)
      } catch (calendarError) {
        const calendarErrorMsg = calendarError instanceof Error ? calendarError.message : "Unknown error"
        console.error("✗ Google Calendar API failed:", calendarErrorMsg)
      }
    } else {
      console.warn(
        isCalendlyBooking
          ? "Calendly booking - Calendly handles the calendar event"
          : "⚠ Google Calendar not configured - skipping calendar sync",
      )
    }

    // ---- Down payment bookings: hold the slot, ask for payment, confirm later ----
    if (depositRequired) {
      const stored: StoredBooking = {
        customerName: payload.customerName,
        customerEmail: payload.customerEmail,
        customerPhone: payload.customerPhone,
        serviceTitle: payload.serviceTitle,
        serviceTitles,
        addons: payload.addons,
        vehicle: payload.vehicle,
        appointmentDate: payload.appointmentDate,
        appointmentTime: payload.appointmentTime,
        appointmentStartIso:
          payload.appointmentStartIso ||
          (hasSchedule ? new Date(`${payload.appointmentDate}T${payload.appointmentTime}:00+08:00`).toISOString() : null),
        slotLabel,
        durationLabel,
        overnight: Boolean(payload.overnight),
        subtotalAmount,
        discountAmount,
        discountLabel,
        totalAmount: finalTotalAmount,
        depositAmount: depositDue,
        referralCode: payload.referralCode,
        leadSource: payload.leadSource,
      }

      const jobId = await addAirtableBooking({
        customerName: payload.customerName,
        customerEmail: payload.customerEmail,
        customerPhone: payload.customerPhone,
        services: serviceTitles,
        addons: payload.addons.map((a) => a.name.split("(")[0].trim()),
        totalAmount: finalTotalAmount,
        vehicle: payload.vehicle,
        appointmentStartIso: stored.appointmentStartIso,
        leadSource: payload.leadSource,
        referralCode: payload.referralCode,
        discountAmount,
        depositRequired: true,
        holdExpiresIso,
        calendarEventId,
        bookingData: JSON.stringify(stored),
      })

      if (!jobId) {
        // Without the Airtable job there's no way to track the payment, so free the slot
        if (calendarEventId) await deleteCalendarEvent(calendarEventId)
        return NextResponse.json(
          { error: "We couldn't save your booking just now. Please try again, or call us at 0917-376-3348." },
          { status: 503 },
        )
      }

      if (calendarEventId) await patchCalendarEvent(calendarEventId, { wdJobId: jobId })

      const token = paymentToken(jobId)
      const link = paymentLink(jobId, token)
      const holdLabel = manilaShortLabel(holdExpiresIso)
      const job = await getAirtableJob(jobId)
      const jobNumber = (job?.fields["Job #"] as number | undefined) ?? null

      const customerMail = depositRequestEmail(stored, link, holdLabel)
      const ownerMail = ownerPendingEmail(stored, jobNumber, holdLabel, reviewLink(jobId, reviewToken(jobId)))
      const [customerSent] = await Promise.all([
        sendMail({ to: payload.customerEmail, ...customerMail }),
        sendMail({ to: getOwnerEmails(), replyTo: payload.customerEmail, ...ownerMail }),
      ])

      return NextResponse.json({
        ok: true,
        depositRequired: true,
        jobId,
        jobNumber,
        token,
        totalAmount: finalTotalAmount,
        depositAmount: depositDue,
        holdExpiresIso,
        emailSent: Boolean(customerSent),
        scheduleLabel: hasSchedule ? slotLabel : null,
      })
    }

    // Every address here gets the "New Booking" alert
    const EXTRA_NOTIFY_EMAILS = ["luismiguelvalladolid007@gmail.com"]
    const ownerEmails = Array.from(
      new Set(
        [BOOKING_OWNER_EMAIL || BOOKING_OWNER_EMAIL_ADDRESS || FALLBACK_OWNER_EMAIL, ...EXTRA_NOTIFY_EMAILS]
          .flatMap((e) => (e || "").split(","))
          .map((e) => e.trim())
          .filter(Boolean),
      ),
    )
    const ownerEmail = ownerEmails.join(", ")
    const customerSubject = "Booking Confirmation - Wayne's Detailing"
    const ownerSubject = `New Booking: ${payload.serviceTitle} - ${payload.customerName || payload.customerPhone} (via ${sourceLabel})`
    const customerText = `WAYNE'S DETAILING\nGET IT DONE\n\nBOOKING CONFIRMED\n\nThank you, ${payload.customerName || "there"}.\nYour appointment has been successfully scheduled.\n\n${bookingText}\n\nQuestions? Reply to this email or call 0917-376-3348.`

    let emailSent = false
    let ownerEmailSent = false
    let emailProvider = ""

    if (RESEND_API_KEY && RESEND_FROM_EMAIL) {
      try {
        const resend = new Resend(RESEND_API_KEY)
        const customerEmailResult = await resend.emails.send({
          from: RESEND_FROM_EMAIL,
          to: payload.customerEmail,
          subject: customerSubject,
          text: customerText,
          html: customerHtml,
        })
        if (!customerEmailResult.error) emailSent = true

        if (ownerEmail) {
          const ownerEmailResult = await resend.emails.send({
            from: RESEND_FROM_EMAIL,
            to: ownerEmails,
            replyTo: payload.customerEmail,
            subject: ownerSubject,
            text: bookingText,
            html: ownerHtml,
          })
          if (!ownerEmailResult.error) ownerEmailSent = true
        }

        emailProvider = "resend"

        const hasGoogleSheetConfig = Boolean(process.env.GOOGLE_SHEET_ID)
        if (hasGoogleSheetConfig) {
          const bookingId = generateBookingId()
          const manilaTime = new Date().toLocaleString("en-US", { timeZone: "Asia/Manila" })
          await appendBookingToSheet({
            bookingId,
            dateSubmitted: manilaTime,
            customerName: payload.customerName,
            customerEmail: payload.customerEmail,
            customerPhone: payload.customerPhone,
            service: payload.serviceTitle,
            addons: formatAddons(payload.addons),
          totalAmount: `PHP ${finalTotalAmount.toLocaleString()}`,
            vehicle: formatVehicle(payload.vehicle),
            appointmentDate: sheetDate,
            appointmentTime: sheetTime,
          })
        }

        await syncToHubSpot(payload, finalTotalAmount, discountAmount)

        return NextResponse.json({ ok: true, emailSent, ownerEmailSent, emailProvider: "resend", eventLink, scheduleLabel: hasSchedule ? slotLabel : null })
      } catch (resendError) {
        const errorMsg = resendError instanceof Error ? resendError.message : "Unknown error"
        console.error("✗ Resend API failed:", errorMsg)
      }
    }

    if (SMTP_HOST && SMTP_PORT && SMTP_USER && SMTP_PASS && SMTP_FROM) {
      try {
        const transporter = nodemailer.createTransport({
          host: SMTP_HOST,
          port: Number(SMTP_PORT),
          secure: Number(SMTP_PORT) === 465,
          auth: {
            user: SMTP_USER,
            pass: SMTP_PASS,
          },
        })

        const sends = [
          transporter.sendMail({
            from: SMTP_FROM,
            to: payload.customerEmail,
            subject: customerSubject,
            text: customerText,
            html: customerHtml,
          }),
        ]
        if (ownerEmail) {
          sends.push(
            transporter.sendMail({
              from: SMTP_FROM,
              to: ownerEmail,
              replyTo: payload.customerEmail,
              subject: ownerSubject,
              text: bookingText,
              html: ownerHtml,
            }),
          )
        }
        const results = await Promise.all(sends)
        emailSent = true
        ownerEmailSent = Boolean(ownerEmail && results.length > 1)
        emailProvider = "smtp"

        const hasGoogleSheetConfig = Boolean(process.env.GOOGLE_SHEET_ID)
        if (hasGoogleSheetConfig) {
          const bookingId = generateBookingId()
          const manilaTime = new Date().toLocaleString("en-US", { timeZone: "Asia/Manila" })
          await appendBookingToSheet({
            bookingId,
            dateSubmitted: manilaTime,
            customerName: payload.customerName,
            customerEmail: payload.customerEmail,
            customerPhone: payload.customerPhone,
            service: payload.serviceTitle,
            addons: formatAddons(payload.addons),
            totalAmount: `PHP ${finalTotalAmount.toLocaleString()}`,
            vehicle: formatVehicle(payload.vehicle),
            appointmentDate: sheetDate,
            appointmentTime: sheetTime,
          })
        }

        await syncToHubSpot(payload, finalTotalAmount, discountAmount)

        return NextResponse.json({ ok: true, emailSent: true, ownerEmailSent, emailProvider: "smtp", eventLink, scheduleLabel: hasSchedule ? slotLabel : null })
      } catch (smtpError) {
        const errorMsg = smtpError instanceof Error ? smtpError.message : "Unknown error"
        console.error("✗ SMTP failed:", errorMsg)
      }
    }

    const hasGoogleSheetConfig = Boolean(process.env.GOOGLE_SHEET_ID)
    if (hasGoogleSheetConfig) {
      const bookingId = generateBookingId()
      const manilaTime = new Date().toLocaleString("en-US", { timeZone: "Asia/Manila" })
      await appendBookingToSheet({
        bookingId,
        dateSubmitted: manilaTime,
        customerName: payload.customerName,
        customerEmail: payload.customerEmail,
        customerPhone: payload.customerPhone,
        service: payload.serviceTitle,
        addons: formatAddons(payload.addons),
        totalAmount: `PHP ${finalTotalAmount.toLocaleString()}`,
        vehicle: formatVehicle(payload.vehicle),
        appointmentDate: sheetDate,
        appointmentTime: sheetTime,
      })
    }

    await syncToHubSpot(payload, finalTotalAmount, discountAmount)

    return NextResponse.json({
      ok: true,
      emailSent: false,
      ownerEmailSent: false,
      eventLink,
      scheduleLabel: hasSchedule ? slotLabel : null,
      message: "Booking saved, but no email provider is configured.",
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to process booking."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}