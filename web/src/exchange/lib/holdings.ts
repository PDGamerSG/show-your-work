import { bookAt, dummyMarket, isDummy } from "./dummy"
import type { Account } from "./fake"
import { worth, type Market } from "./market"

export interface Holding {
  market: Market
  lots: number
  /** In millionths of a dollar, at the price a buyer pays now. */
  value: number
}

/** The steps of a market that is not open. Only the simulated ones are known without asking. */
export const knownMarket = (symbol: string, open: Market | null) =>
  open?.symbol === symbol ? open : isDummy(symbol) ? dummyMarket(symbol) : null

/** Everything the visitor owns, with what waiting orders set aside. */
export function holdings(account: Account, now = Date.now()): Holding[] {
  const lots = new Map(Object.entries(account.coins))
  for (const o of account.orders)
    if (o.side === "sell")
      lots.set(o.symbol, (lots.get(o.symbol) ?? 0) + o.held)
  return [...lots]
    .filter(([symbol, n]) => n > 0 && isDummy(symbol))
    .map(([symbol, n]) => {
      const market = dummyMarket(symbol)
      const bid = Math.max(...bookAt(symbol, now).bids.keys())
      return { market, lots: n, value: Math.floor(worth(market, bid, n)) }
    })
    .sort((a, b) => b.value - a.value)
}

/** Dollars, free and set aside, and all currencies at today's price. */
export function worthNow(account: Account, held: Holding[]) {
  const waiting = account.orders.reduce(
    (n, o) => n + (o.side === "buy" ? o.held : 0),
    0
  )
  const currencies = held.reduce((n, h) => n + h.value, 0)
  const total = account.cash + waiting + currencies
  return { waiting, currencies, total, change: total - account.deposited }
}
