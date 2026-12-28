import { type Check, has, listOf, once } from "@/lib/data"
import type { Period } from "@/lib/types"

/** What was already ordered for a position on the chosen day. */
export const ORDER = { keep: 0, close: 1, halve: 2, keepHalf: 3 } as const

export type LimitName = "daily" | "monthly" | "halve" | "flat" | "retire"

export interface RealMove {
  id: string
  /** A currency, or USD for the dollar against all nine. */
  currency: string
  fixings: number
  start: string
  end: string
  moves: number[]
}

export interface CheckStep {
  balance: number
  past: number[]
  order: number[]
  reached: LimitName[]
}

export interface PeriodFile {
  dates: string[]
  balance: number[]
  /** How many positions belong to each day. The lists in `held` follow in that order. */
  count: number[]
  held: {
    currency: number[]
    weight: number[]
    stop: number[]
    order: number[]
  }
  opening: {
    day: number[]
    currency: number[]
    weight: number[]
    distance: number[]
  }
  picks: { fullest: number; dollars: number; jumps: number }
  checks: {
    day: number
    first: number[]
    second: number[]
    steps: CheckStep[]
  }[]
}

export interface ShockFile {
  label: string
  currencies: string[]
  /** The rules' own stress jump for each currency. */
  gaps: number[]
  limits: Record<LimitName, number>
  flat_days: number
  cooloff_days: number
  start_balance: number
  history: {
    start: string
    end: string
    days: number
    /** Every one-fixing move, small to large, in thousandths of a percent. */
    sizes: Record<string, number[]>
  }
  shocks: RealMove[]
  periods: Record<Period, PeriodFile>
}

const numbers = (length?: number): Check => {
  return (v) =>
    Array.isArray(v) &&
    v.every(Number.isFinite) &&
    (length === undefined || v.length === length)
}

const isPeriod: Check = (v) => {
  if (!has("dates", "balance", "count", "held", "opening", "picks")(v))
    return false
  const p = v as PeriodFile
  const days = p.dates.length
  if (!days || !numbers(days)(p.balance) || !numbers(days)(p.count))
    return false
  const held = p.count.reduce((sum, n) => sum + n, 0)
  const opened = p.opening.day?.length
  return (
    [p.held.currency, p.held.weight, p.held.stop, p.held.order].every(
      numbers(held)
    ) &&
    [p.opening.currency, p.opening.weight, p.opening.distance].every(
      numbers(opened)
    ) &&
    [p.picks.fullest, p.picks.dollars, p.picks.jumps].every(
      (i) => Number.isInteger(i) && i >= 0 && i < days
    )
  )
}

export const isShock: Check = (v) => {
  if (!has("label", "currencies", "limits", "history", "periods")(v))
    return false
  const s = v as ShockFile
  const n = s.currencies.length
  return (
    numbers(n)(s.gaps) &&
    ["USD", ...s.currencies].every((c) =>
      numbers(s.history.days)(s.history.sizes?.[c])
    ) &&
    listOf(has("id", "currency", "fixings", "start", "end"))(s.shocks) &&
    s.shocks.every((shock) => numbers(n)(shock.moves)) &&
    Object.values(s.periods).length > 0 &&
    Object.values(s.periods).every(isPeriod)
  )
}

/** One file for each period. The view shows one at a time. */
export const loadShock = (period: Period) =>
  once<ShockFile>(
    `lab/shock/${period}.json`,
    (v) => isShock(v) && period in (v as ShockFile).periods
  )
