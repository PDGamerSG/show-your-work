/** public/early.js reads the same key. */
const BEEN_HERE = "trademaster-been-here"

/**
 * Somebody who opens the dashboard for the first time lands on "Start here", and after that on the
 * overview. A link to one place always opens that place.
 */
export function welcome() {
  if (window.location.hash.length > 1) return
  try {
    if (localStorage.getItem(BEEN_HERE)) return
    localStorage.setItem(BEEN_HERE, "yes")
  } catch {
    return // We could not remember it, and nobody should see the guide every time.
  }
  window.history.replaceState(null, "", "#/guide")
}
