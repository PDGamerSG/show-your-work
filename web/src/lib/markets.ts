import { CURRENCY_NAMES } from "./day"
import type { Trade } from "./types"

export interface Market {
  currency: string
  name: string
  trades: number
  net: number
  /** The running total after each trade, from zero. */
  running: number[]
  /** The day its last trade opened. */
  last: string
}

/** What the system made in each currency, the best first. */
export function marketsOf(trades: Trade[]): Market[] {
  return Object.entries(CURRENCY_NAMES)
    .map(([currency, name]) => {
      const own = trades
        .filter((t) => t.currency === currency)
        .sort((a, b) => a.closed.localeCompare(b.closed))
      const running = [0]
      for (const t of own) running.push(running[running.length - 1] + t.net_pnl)
      return {
        currency,
        name,
        trades: own.length,
        net: running[running.length - 1],
        running,
        last: own.reduce((day, t) => (t.opened > day ? t.opened : day), ""),
      }
    })
    .sort((a, b) => b.net - a.net)
}
