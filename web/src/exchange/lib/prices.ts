import { dummy } from "./dummy"
import { feed, type Feed } from "./feed"
import { currentMode, type Mode } from "./modes"
import type { Market } from "./market"
import type { Snapshot } from "./real-book"
import * as rest from "./rest"
import type { Candle, Ticker, Trade } from "./rest"

/** What the page needs from any source of prices. */
export interface Prices {
  getTickers(): Promise<Ticker[]>
  getMarket(symbol: string): Promise<Market>
  getDepth(symbol: string): Promise<Snapshot>
  getTrades(symbol: string): Promise<Trade[]>
  getCandles(symbol: string, interval: string, days: number): Promise<Candle[]>
  feed: Pick<Feed, "on" | "onLine">
}

const live: Prices = { ...rest, feed }

/** Dummy prices are made here, in the browser. Only the live half ever asks another site. */
export const pricesOf = (mode: Mode = currentMode()): Prices =>
  mode === "live" ? live : dummy

export async function getTicker(
  prices: Prices,
  symbol: string
): Promise<Ticker> {
  const found = (await prices.getTickers()).find((t) => t.symbol === symbol)
  if (!found) throw new Error(`There is no market called ${symbol}`)
  return found
}
