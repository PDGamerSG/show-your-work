import type { Trade } from "./data"
import { applyPicks, FILTERS, type Option, type Picks } from "./filters"

export interface Totals {
  trades: number
  wins: number
  winRate: number | null
  total: number
  averageWin: number | null
  averageLoss: number | null
  /** Money won for each dollar lost. Empty without a loss. */
  profitFactor: number | null
  losingRun: number
  costs: number
}

const sum = (list: number[]) => list.reduce((total, x) => total + x, 0)
const mean = (list: number[]) => (list.length ? sum(list) / list.length : null)

/** The trades must be in the order in which they closed. */
export function totalsOf(trades: Trade[]): Totals {
  const won = trades.filter((t) => t.won).map((t) => t.net)
  const lost = trades.filter((t) => !t.won).map((t) => t.net)
  let run = 0
  let losingRun = 0
  for (const t of trades) {
    run = t.won ? 0 : run + 1
    losingRun = Math.max(losingRun, run)
  }
  return {
    trades: trades.length,
    wins: won.length,
    winRate: trades.length ? won.length / trades.length : null,
    total: sum(won) + sum(lost),
    averageWin: mean(won),
    averageLoss: mean(lost),
    profitFactor: sum(lost) < 0 ? sum(won) / -sum(lost) : null,
    losingRun,
    costs: sum(trades.map((t) => t.costs)),
  }
}

/** Under this many trades we call a group too small. */
export const FEW = 30

/** How far luck alone moves a win rate of one half, in points, 19 times out of 20. */
export const luckPoints = (trades: number) =>
  Math.round(100 * 1.96 * Math.sqrt(0.25 / trades))

export const GROUPS = [
  { id: "currency", name: "Currency" },
  { id: "year", name: "Year" },
  { id: "exit", name: "Closed by" },
  { id: "factor", name: "Factor" },
  { id: "length", name: "Length" },
]

export const readGroup = (value: string | null) =>
  GROUPS.find((g) => g.id === value) ?? GROUPS[0]

/** One row for each choice. Its own filter is left out, so the other choices stay in view. */
export function groupTotals(
  trades: Trade[],
  picks: Picks,
  group: string
): (Option & { totals: Totals })[] {
  const filter = FILTERS.find((f) => f.id === group)!
  const rest = { ...picks }
  delete rest[group]
  const matching = applyPicks(trades, rest)
  return filter.options(trades).map(({ value, label }) => ({
    value,
    label,
    totals: totalsOf(matching.filter((t) => filter.test(t, value))),
  }))
}

export const BIN = 0.25

/** The edges of the bars, the same for every filter. */
export function binRange(trades: Trade[]): [low: number, high: number] {
  const all = trades.map((t) => t.multiple)
  return [
    Math.floor(Math.min(-1, ...all) / BIN) * BIN,
    (Math.floor(Math.max(1, ...all) / BIN) + 1) * BIN,
  ]
}

export interface Bin {
  from: number
  to: number
  count: number
}

export function histogram(trades: Trade[], [low, high]: [number, number]) {
  const bins: Bin[] = Array.from(
    { length: Math.round((high - low) / BIN) },
    (_, i) => ({ from: low + i * BIN, to: low + (i + 1) * BIN, count: 0 })
  )
  for (const t of trades) bins[Math.floor((t.multiple - low) / BIN)].count += 1
  return bins
}

export interface RunningPoint {
  /** Milliseconds, so that the axis is a real time axis. */
  time: number
  all: number
  matching: number
}

export const timeOf = (day: string) => Date.parse(`${day}T00:00:00Z`)

/** The total after each closing day, from the first day of the period to the last. */
export function runningTotal(
  trades: Trade[],
  matching: Trade[],
  dates: string[]
): RunningPoint[] {
  const chosen = new Set(matching.map((t) => t.id))
  let all = 0
  let some = 0
  const points = [{ time: timeOf(dates[0]), all, matching: some }]
  for (const t of trades) {
    all += t.net
    if (chosen.has(t.id)) some += t.net
    const point = { time: timeOf(t.closed), all, matching: some }
    if (points[points.length - 1].time === point.time)
      points[points.length - 1] = point
    else points.push(point)
  }
  const last = timeOf(dates[dates.length - 1])
  if (points[points.length - 1].time < last)
    points.push({ time: last, all, matching: some })
  return points
}
