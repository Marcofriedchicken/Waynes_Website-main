"use client"

import { useEffect, useState } from "react"
import { DECEMBER_PROMO_ENDS_AT, DECEMBER_PROMO_SLOTS } from "./promo-config"

// December promo. Everything promo-related on the site reads from here.
// Promo buttons open the booking form (see lib/booking-events.ts).
// After `endsAt` the banner, promo card and popup option hide themselves.
export const decemberPromo = {
  endsAt: DECEMBER_PROMO_ENDS_AT, // Manila time
  slots: DECEMBER_PROMO_SLOTS,
}

export function usePromoActive() {
  // Start hidden so server and browser render the same thing, then check the date.
  const [active, setActive] = useState(false)
  useEffect(() => {
    setActive(Date.now() < new Date(decemberPromo.endsAt).getTime())
  }, [])
  return active
}
