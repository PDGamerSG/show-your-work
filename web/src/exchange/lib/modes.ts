/** The two halves of the page. Each has its own prices, and never sees the other's. */
export type Mode = "dummy" | "live"

/**
 * Where visitors may trade with fake money. Live prices are only shown for now. To let people
 * practise on them later, set `live` to true: the fake book and account already work with both.
 */
export const TRADING: Record<Mode, boolean> = { dummy: true, live: false }

/** The money each half counts in, and the market it opens with. */
export const MONEY: Record<Mode, string> = { dummy: "USD", live: "USDC" }
export const FIRST: Record<Mode, string> = {
  dummy: "EUR_USD",
  live: "BTC_USDC",
}

/** "/live/trade/BTC_USDC" -> "live". Everything else is dummy, so nobody lands on live by accident. */
export const modeOf = (path: string): Mode =>
  /^\/live(\/|$)/.test(path) ? "live" : "dummy"
export const currentMode = () => modeOf(window.location.hash.slice(1))

export const pathTo = (screen: string, mode = currentMode()) =>
  mode === "live" ? `/live${screen}` : screen
