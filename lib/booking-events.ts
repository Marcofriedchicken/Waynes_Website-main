// Lets any component open the booking form, even ones outside the page that
// owns the BookingModal (navbar promo bar, contact popup, ...).
// Links to "/#book" also open it on page load.

export const OPEN_BOOKING_EVENT = "wd:open-booking"
export const BOOKING_HASH = "#book"

/** Opens the booking form, optionally with an add-on (e.g. "headlight-restoration") or a service already picked. */
export function openBookingModal(addOnId?: string, serviceId?: string) {
  if (typeof window === "undefined") return
  if (window.location.pathname !== "/") {
    window.location.href = "/" + BOOKING_HASH
    return
  }
  window.dispatchEvent(new CustomEvent(OPEN_BOOKING_EVENT, { detail: { addOnId, serviceId } }))
}

export const PROMO_ADDON_ID = "free-paint-check"
