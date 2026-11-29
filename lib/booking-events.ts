// Lets any component open the booking form, even ones outside the page that
// owns the BookingModal (navbar promo bar, contact popup, ...).
// Links to "/#book" also open it on page load.

export const OPEN_BOOKING_EVENT = "wd:open-booking"
export const BOOKING_HASH = "#book"

export function openBookingModal() {
  if (typeof window === "undefined") return
  if (window.location.pathname !== "/") {
    window.location.href = "/" + BOOKING_HASH
    return
  }
  window.dispatchEvent(new Event(OPEN_BOOKING_EVENT))
}
