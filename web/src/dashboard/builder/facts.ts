import type { Reason } from "./book"
import type { Run } from "./engine"
import type { FixedRules, Market } from "./pack"
import { YEAR } from "./factors"

/** The numbers under the chart. Shares, not percent. */
export interface Facts {
  totalReturn: number
  largestFall: number
  trades: number
  wins: number
  winRate: number | null
  costs: number
  months: number
  monthsHit: number
  /** Sharpe ratio: the average gain of a year divided by its usual swing. */
  score: number
  /** The usual swing of a year. */
  swing: number
  reasons: Partial<Record<Reason, number>>
  halfSizeDays: number
  closedDays: number
  /** The day of the overall loss limit, after which nothing traded. */
  retired: string | null
}

export function fallsOf(equity: Float64Array): Float64Array {
  let high = 0
  return equity.map((x) => {
    high = Math.max(high, x)
    return x / high - 1
  })
}

export function dailyReturns(equity: Float64Array): Float64Array {
  return equity.map((x, i) => (i ? x / equity[i - 1] - 1 : 0))
}

/** The average and the spread of a year. Python's metrics.py uses the same two sums. */
export function yearly(daily: Float64Array) {
  const mean = daily.reduce((sum, x) => sum + x, 0) / daily.length
  const squares = daily.reduce((sum, x) => sum + (x - mean) ** 2, 0)
  const swing = Math.sqrt((squares / (daily.length - 1)) * YEAR)
  return { swing, score: swing > 0 ? (mean * YEAR) / swing : 0 }
}

function monthlyReturns({ first, equity }: Run, { dates }: Market): number[] {
  const months: number[] = []
  let before = equity[0]
  equity.forEach((x, i) => {
    const month = dates[first + i].slice(0, 7)
    if (dates[first + i + 1]?.slice(0, 7) === month && i < equity.length - 1)
      return
    months.push(x / before - 1)
    before = x
  })
  return months
}

export function factsOf(run: Run, market: Market, rules: FixedRules): Facts {
  const { equity, trades, factor } = run
  const months = monthlyReturns(run, market)
  const wins = trades.filter((trade) => trade.net > 0).length
  const reasons: Facts["reasons"] = {}
  for (const { reason } of trades) reasons[reason] = (reasons[reason] ?? 0) + 1
  const ordered = factor.subarray(0, -1) // no order is written on the last day
  return {
    totalReturn: equity[equity.length - 1] / equity[0] - 1,
    largestFall: fallsOf(equity).reduce((low, x) => Math.min(low, x), 0),
    trades: trades.length,
    wins,
    winRate: trades.length ? wins / trades.length : null,
    costs: run.costs.reduce((sum, x) => sum + x, 0),
    months: months.length,
    monthsHit: months.filter((x) => x >= rules.target_monthly).length,
    ...yearly(dailyReturns(equity)),
    reasons,
    halfSizeDays: ordered.filter((x) => x === 0.5).length,
    closedDays: ordered.filter((x) => x === 0).length,
    retired: run.retired === null ? null : market.dates[run.retired],
  }
}
