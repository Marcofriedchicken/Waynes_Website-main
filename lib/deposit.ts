// Down payment rules for website bookings. Shared by the booking form and the API.
//
// Bookings that include any service or add-on listed below need a 30% down
// payment before the slot is confirmed. Everything else books instantly.
// Mixed bookings (e.g. Essential Wash + Interior Detail) pay 30% of the WHOLE total.

export const DEPOSIT_PERCENT = 30

// ---- On/off switch ---------------------------------------------------------
//   "test": only bookings whose email contains "+deposittest" (e.g.
//           waynesdetailing2026+deposittest@gmail.com) go through the down payment
//           flow; every real customer books exactly as before, and the
//           "30% down" labels stay hidden.
//   "on":   everyone booking the services below pays the down payment.
//   "off":  nobody does.
export type DepositMode = "off" | "test" | "on"
// Turned off Dec 2026: no down payment for any service; everything books instantly.
export const DEPOSIT_MODE = "off" as DepositMode
export const TEST_EMAIL_TAG = "+deposittest"

/** Whether the down payment flow applies to a booking made with this email. */
export function depositsApplyTo(email: string | null | undefined) {
  if (DEPOSIT_MODE === "on") return true
  if (DEPOSIT_MODE === "test") return String(email || "").toLowerCase().includes(TEST_EMAIL_TAG)
  return false
}

/** Show "30% down payment" labels on the public service cards. */
export const DEPOSIT_LABELS_PUBLIC = DEPOSIT_MODE === "on"

/** Main services that need a down payment (titles as used on the website). */
export const DEPOSIT_SERVICES = [
  "Bronze Pack",
  "Silver Pack",
  "Gold Pack",
  "Paint Correction",
  "Diamond Graphene Ceramic",
  "Titanium Graphene Ceramic",
  // Older names of the two ceramic services
  "Diamond Ceramic",
  "Titanium Ceramic Shield",
  "Ceramic Coating 3yr",
  "Ceramic Coating 5yr",
]

/** Add-ons (special services) that need a down payment. */
export const DEPOSIT_ADDONS = ["Interior Detail", "Car Ceramic Booster", "Ceramic Coat"]

/** Minutes the customer has to send their payment reference before the slot is released. */
export const HOLD_MINUTES = 30

/** Shown on the payment screen and in emails. */
export const CANCELLATION_POLICY =
  "Need to move your slot? Reschedule for free up to 24 hours before your appointment by calling or texting 0917-376-3348. " +
  "If you cancel less than 24 hours before, or don't show up, your down payment is forfeited."

export const CONFIRMATION_PROMISE = "We'll confirm your payment within 1 hour (7AM–7PM)."

/** Where customers can send the down payment. Images live in /public/payments. */
export const PAYMENT_METHODS = [
  {
    id: "GCash",
    label: "GCash",
    accountName: "Rene Jose V.",
    accountHint: "Mobile no. +63 917 376 ••••",
    qrImage: "/payments/gcash-qr.jpg",
  },
  {
    id: "RCBC / InstaPay",
    label: "RCBC / InstaPay",
    accountName: "Rene Jose Valladolid",
    accountHint: "RCBC account •••• 9756 · scan with GCash, Maya or any bank app",
    qrImage: "/payments/rcbc-instapay-qr.jpg",
  },
] as const

const norm = (s: string) => s.split("(")[0].trim().toLowerCase()

export function serviceNeedsDeposit(title: string) {
  return DEPOSIT_SERVICES.some((s) => norm(s) === norm(title))
}

export function addonNeedsDeposit(name: string) {
  return DEPOSIT_ADDONS.some((a) => norm(a) === norm(name))
}

export function bookingNeedsDeposit(serviceTitles: string[], addonNames: string[]) {
  return serviceTitles.some(serviceNeedsDeposit) || addonNames.some(addonNeedsDeposit)
}

/** 30% of the total, rounded up to the nearest peso so it's easy to send. */
export function depositAmount(total: number) {
  if (!total || total <= 0) return 0
  return Math.ceil((total * DEPOSIT_PERCENT) / 100)
}
