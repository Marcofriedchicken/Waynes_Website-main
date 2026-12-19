// Paint Protection Film (PPF) packages. Shared by the website cards, the PPF
// booking form and the booking APIs.
//
// PPF rules: full-body installs only, one package per booking, no add-ons, no
// partner discount, no down payment, no same-day bookings. Cars are dropped off
// in the morning and take a bay for the whole day.

export const PPF_DROPOFF_TIME = "07:00" // start of the calendar booking
export const PPF_DROPOFF_WINDOW = "7:00 AM to 10:00 AM" // what customers are told
export const PPF_DURATION_MINUTES = 720 // 7 AM - 7 PM, a full shop day
export const PPF_DURATION_LABEL = "1 day (full body)"
export const PPF_PHONE = "0917-376-3348"

export type PpfSize = "Small" | "Medium" | "Large"

// pricingType = the vehicle size in the admin pricing page that holds this PPF price
export const PPF_SIZES: { size: PpfSize; vehicles: string; pricingType: string }[] = [
  { size: "Small", vehicles: "Compact / Hatch / Sedan", pricingType: "Sedan Type" },
  { size: "Medium", vehicles: "APV / AUV / MPV / SUV / Pick-up", pricingType: "SUV/Pick-up" },
  { size: "Large", vehicles: "Lifted / Van / L300", pricingType: "Lifted/Van/L300" },
]

export type PpfPackage = {
  id: string
  title: string // name used in bookings, emails and the calendar
  name: string
  brand: "STEK" | "XPEL"
  logo: string
  origin?: string
  thickness: string
  tagline: string
  description: string
  features: string[]
  accent: string
  prices: Record<PpfSize, number>
}

const features = (warrantyYears: number) => [
  "Full Detail Exterior",
  "Full Detail Interior",
  "Full-Body Film with Wrapped Edges",
  "Free 2-Week Post-Install Inspection",
  `${warrantyYears} Years Warranty`,
  "Free Replacement of 5 Panels Within Warranty",
]

export const PPF_PACKAGES: PpfPackage[] = [
  {
    id: "ppf-essential",
    title: "Essential Protection - STEK 8 MIL",
    name: "Essential Protection",
    brand: "STEK",
    logo: "/images/ppf/stek.png",
    thickness: "8 MIL",
    tagline: "Reliable, economical yet effective",
    description:
      "Quality OEM paint protection film that shields your paint from everyday chips, scratches and road grime, at an easy entry price.",
    features: features(3),
    accent: "#ED0407",
    prices: { Small: 80000, Medium: 115000, Large: 145000 },
  },
  {
    id: "ppf-premium",
    title: "Premium Protection - XPEL 8 MIL",
    name: "Premium Protection",
    brand: "XPEL",
    logo: "/images/ppf/xpel.png",
    origin: "USA",
    thickness: "8 MIL",
    tagline: "Smart, everyday protection",
    description:
      "Premium XPEL film that guards your paint from chips, scratches and stains, with a self-healing, high-gloss finish.",
    features: features(3),
    accent: "#C0C0C0",
    prices: { Small: 200000, Medium: 240000, Large: 300000 },
  },
  {
    id: "ppf-ultimate",
    title: "Ultimate Protection - XPEL 10 MIL",
    name: "Ultimate Protection",
    brand: "XPEL",
    logo: "/images/ppf/xpel.png",
    origin: "USA",
    thickness: "10 MIL",
    tagline: "Maximum impact resistance",
    description:
      "Our thickest XPEL film for stronger defense against rock chips and road debris, with the same self-healing, showroom shine.",
    features: features(5),
    accent: "#D4A843",
    prices: { Small: 240000, Medium: 260000, Large: 320000 },
  },
]

export const PPF_TITLES = PPF_PACKAGES.map((p) => p.title)

export const findPpfByTitle = (title: string) => PPF_PACKAGES.find((p) => p.title === title)

/** Price from the admin pricing page when it's set there, otherwise the price above. */
export function ppfPrice(pkg: PpfPackage, size: PpfSize, pricedServices?: any[] | null): number {
  const row = PPF_SIZES.find((s) => s.size === size)!
  const fromAdmin = pricedServices?.find((s) => s.slug === pkg.id)?.prices?.[row.pricingType]
  return fromAdmin?.price > 0 ? Number(fromAdmin.effective_price) : pkg.prices[size]
}

/** Today's date in Manila as YYYY-MM-DD. */
export function manilaToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}
