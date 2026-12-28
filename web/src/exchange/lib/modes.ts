/** The two sources of moving prices. Neither ever sees the other's. */
export type Mode = "dummy" | "live"

/** The three sections of the page. The historical one has one price a day, so it has its own screen. */
export type Section = Mode | "past"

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

/** "/past/JPY" -> "past" */
export const sectionOf = (path: string): Section =>
  /^\/past(\/|$)/.test(path) ? "past" : modeOf(path)

/** "/live/trade/BTC_USDC" -> "live". Everything else is dummy, so nobody lands on live by accident. */
export const modeOf = (path: string): Mode =>
  /^\/live(\/|$)/.test(path) ? "live" : "dummy"

/** The exchange is one part of the dashboard, so its addresses start with this. */
const ROOT = "#/exchange"

/** "#/exchange/past/JPY" -> "/past/JPY". It opens on the first simulated market. */
export const pathNow = (): string => {
  const { hash } = window.location
  const path = hash.startsWith(ROOT) ? hash.slice(ROOT.length) : hash.slice(1)
  return path.split("?")[0] || `/trade/${FIRST.dummy}`
}
export const addressOf = (path: string) => ROOT + path

export const currentMode = () => modeOf(pathNow())

export const pathTo = (screen: string, mode = currentMode()) =>
  mode === "live" ? `/live${screen}` : screen
