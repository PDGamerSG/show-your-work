/** One pair, with its smallest steps. Prices are counted in ticks and sizes in lots. */
export interface Market {
  symbol: string
  base: string
  quote: string
  /** Digits after the point, for prices and for sizes. */
  priceDigits: number
  sizeDigits: number
}

export const baseOf = (symbol: string) => symbol.split("_")[0]
export const quoteOf = (symbol: string) => symbol.split("_")[1] ?? "USDC"
export const isPerp = (symbol: string) => symbol.endsWith("_PERP")
/** Fake money is dollars: "USD" for dummy prices, "USDC" for live ones. */
export const inDollars = (symbol: string) =>
  ["USD", "USDC"].includes(quoteOf(symbol))
export const canTrade = (symbol: string) => !isPerp(symbol) && inDollars(symbol)

export const toTicks = (m: Market, price: string | number) =>
  Math.round(Number(price) * 10 ** m.priceDigits)
export const toLots = (m: Market, size: string | number) =>
  Math.round(Number(size) * 10 ** m.sizeDigits)
/** Never more than was asked for, so a "Max" button cannot overshoot. */
export const toLotsDown = (m: Market, size: number) =>
  Math.floor(size * 10 ** m.sizeDigits + 1e-6)
export const showTicks = (m: Market, ticks: number) =>
  (ticks / 10 ** m.priceDigits).toFixed(m.priceDigits)
export const showLots = (m: Market, lots: number) =>
  (lots / 10 ** m.sizeDigits).toFixed(m.sizeDigits)

/** Money is counted in millionths of a dollar. */
export const MICRO = 1_000_000

/** The value of a trade in millionths of a dollar, before rounding. */
export const worth = (m: Market, ticks: number, lots: number) =>
  (ticks * lots * MICRO) / 10 ** (m.priceDigits + m.sizeDigits)
