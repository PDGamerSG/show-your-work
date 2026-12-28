import { percent, years } from "./format"
import type { Equity, Month, Num, Summary } from "./types"

/** The plain result, said first. */
export function plainResult(s: Summary): { headline: string; detail: string } {
  const span = years(s.start, s.end)
  if (s.trades === 0) {
    return {
      headline: "It never traded.",
      detail: `In ${span}, no vote was strong enough and allowed by the risk check. The balance did not move.`,
    }
  }
  const total = s.total_return
  if (total === null) {
    return {
      headline: "There is no result.",
      detail: "The total return is missing from the data.",
    }
  }
  const rounded = Number((total * 100).toFixed(1))
  const headline =
    rounded > 0
      ? `It made ${percent(total)} in ${span}, after costs.`
      : rounded < 0
        ? `It lost ${percent(Math.abs(total))} in ${span}, after costs.`
        : `It ended where it started after ${span}.`
  const yearly = s.yearly_return
  const each =
    yearly === null
      ? ""
      : `That is ${percent(Math.abs(yearly))} a year ${yearly < 0 ? "less" : "more"} than cash would have earned.`
  return { headline, detail: `${each} ${luck(s)}`.trim() }
}

/** The result in two words: "lost 7.3%". */
export function shortResult(s: Summary | undefined): string {
  if (!s || s.total_return === null || s.trades === 0) return "no result"
  const word = s.total_return < 0 ? "lost" : "made"
  return `${word} ${percent(Math.abs(s.total_return))}`
}

/** The other period in one sentence: "it lost 7.3% after costs." */
export function otherResult(s: Summary): string {
  if (s.total_return === null || s.trades === 0) return "it has no result."
  return `it ${shortResult(s)} after costs.`
}

/** Does the 95% range for the average day include zero? */
export function luck(s: Summary): string {
  const { mean_daily_low: low, mean_daily_high: high } = s
  if (low === null || high === null) return ""
  if (low > 0) return "The likely range for an average day is above zero."
  if (high < 0) return "The likely range for an average day is below zero."
  return "The likely range for an average day includes zero, so luck alone could explain it."
}

export interface Comparison {
  id: "system" | "hold_all" | "carry_only" | "trend_only"
  name: string
  about: string
}

export const COMPARISONS: Comparison[] = [
  {
    id: "system",
    name: "This system",
    about: "Five factors and the risk check",
  },
  {
    id: "hold_all",
    name: "Hold all nine",
    about: "Always buying, with our sizes and stops",
  },
  {
    id: "carry_only",
    name: "Carry only",
    about: "One factor, and its vote is enough",
  },
  {
    id: "trend_only",
    name: "Trend only",
    about: "One factor, and its vote is enough",
  },
]

export function lastValue(values: Num[]): Num {
  for (let i = values.length - 1; i >= 0; i--)
    if (values[i] !== null) return values[i]
  return null
}

export function change(values: Num[]): Num {
  const first = values.find((v) => v !== null) ?? null
  const last = lastValue(values)
  return first === null || last === null || first === 0
    ? null
    : last / first - 1
}

/** One sentence that puts the system beside the simple choices. */
export function versusSimple(equity: Equity): string {
  const own = change(equity.system)
  if (own === null) return ""
  const better = COMPARISONS.slice(1).filter((c) => {
    const other = change(equity[c.id] ?? [])
    return other !== null && other > own
  })
  if (better.length === 0)
    return "None of the three simple choices ended higher."
  const names = better.map((c) => c.name.toLowerCase())
  const list =
    names.length === 1
      ? names[0]
      : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
  return `Ended higher than the system: ${list}.`
}

export type MonthMark = "hit" | "short" | "lost" | "none"

export function monthMark(m: Month | undefined): MonthMark {
  if (!m || m.return === null) return "none"
  if (m.hit) return "hit"
  return m.return < 0 ? "lost" : "short"
}

/** Rows of twelve, one per year. Months outside the test are undefined. */
export function calendar(
  months: Month[]
): { year: string; months: (Month | undefined)[] }[] {
  const rows = new Map<string, (Month | undefined)[]>()
  for (const m of months) {
    const [year, number] = m.month.split("-")
    const row = rows.get(year) ?? Array<Month | undefined>(12).fill(undefined)
    row[Number(number) - 1] = m
    rows.set(year, row)
  }
  return [...rows]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([year, row]) => ({ year, months: row }))
}

/** The first date of every few years, for a quiet axis. */
export function yearTicks(dates: string[], most = 6): string[] {
  const firsts: string[] = []
  let seen = ""
  for (const day of dates) {
    const year = day.slice(0, 4)
    if (year !== seen) firsts.push(day)
    seen = year
  }
  const every = Math.max(1, Math.ceil(firsts.length / most))
  return firsts.filter((_, i) => i % every === 0)
}

/** Round numbers that cover the data, for an axis. The first and last are its ends. */
export function niceTicks(values: Num[], most = 6): number[] {
  const real = values.filter(
    (v): v is number => v !== null && v !== undefined && Number.isFinite(v)
  )
  if (real.length === 0) return [0, 1]
  const low = Math.min(...real)
  const high = Math.max(...real)
  const span = high - low || Math.abs(high) * 0.1 || 1
  const power = 10 ** Math.floor(Math.log10(span / most))
  const step =
    [1, 2, 5, 10].map((n) => n * power).find((n) => span / n <= most - 1) ??
    10 * power
  const first = Math.floor(low / step + 1e-9)
  const last = Math.max(first + 1, Math.ceil(high / step - 1e-9))
  return Array.from({ length: last - first + 1 }, (_, i) =>
    Number(((first + i) * step).toPrecision(12))
  )
}

export function lossNote(s: Summary): string {
  const times = s.worst_loss_against_plan
  if (times == null || s.trades === 0)
    return "There is no closed trade to compare."
  if (times <= 1)
    return "No trade lost more than planned. That can still happen: a price can jump past the stop."
  return `The worst miss lost ${times.toFixed(1)} times what that trade had planned. The stop is checked once a day, so a jump can go past it.`
}
