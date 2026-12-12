import { useEffect } from 'react'

// Table reservations come from the Nexzo booking app. Its address is set at build time
// (VITE_BOOKING_APP_URL); without it the reservation button is not shown, so the
// published site never links to an address that doesn't work.
const app = (import.meta.env.VITE_BOOKING_APP_URL ?? '').trim().replace(/\/+$/, '')
const slug = (import.meta.env.VITE_BOOKING_SLUG ?? '').trim()

export const booking = app && slug ? { page: `${app}/book/${slug}`, popup: `${app}/embed/${slug}`, script: `${app}/widget.js` } : null

/** Loads the booking app's script, which opens the reservation form in a pop-up over the site. */
export function useBookingWidget() {
  useEffect(() => {
    if (!booking || document.querySelector(`script[src="${booking.script}"]`)) return
    const script = document.createElement('script')
    script.src = booking.script
    script.defer = true
    document.body.appendChild(script)
  }, [])
}
