// December promo settings shared by the site (lib/promo.ts) and the API routes.
export const DECEMBER_PROMO_ENDS_AT = "2026-12-31T23:59:59+08:00" // Manila time
export const DECEMBER_PROMO_SLOTS = 20

// Free paint check: a ₱0 add-on that books a 10-minute slot while the promo runs.
export const FREE_PAINT_CHECK = {
  slug: "free-paint-check",
  name: "Free Paint Check",
  durationMinutes: 10,
}

export function isDecemberPromoActive(now = new Date()) {
  return now.getTime() < new Date(DECEMBER_PROMO_ENDS_AT).getTime()
}
