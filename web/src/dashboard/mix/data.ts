import { has, isObject, listOf, once, type Check } from "@/lib/data"
import type { Period } from "@/lib/types"

export const PERIODS: Period[] = ["development", "final"]

/** Shares of the money, one for each system, that add up to 1. */
export type Parts = number[]
export type YearlyParts = Record<string, Parts>

export interface System {
  id: string
  name: string
  about: string
  idea: string | null
  /** It reached the overall loss limit and stopped: practice, then the final test. */
  closed: [boolean, boolean]
}

export interface Balances {
  /** The start, then the last day of each week and of each month. */
  dates: string[]
  week_ends: (0 | 1)[]
  /** One list for each system, in millionths of the start. */
  balance: number[][]
}

/** `worst_year` is the year and its return. */
export interface Numbers {
  total: number
  swing: number
  fall: number
  worst_year: [year: number, made: number]
}

/** `daily_fall` counts every day. The page has weeks and months only. */
export type Saved = Numbers & { daily_fall: number }

export interface Way {
  id: string
  name: string
  about: string
  parts: Parts
  results: Record<Period, Saved>
  yearly?: YearlyParts
  yearly_results?: Record<Period, Saved>
}

export interface Effect {
  member_swing: number
  member_fall: number
  member_total: number
  /** Systems that fell further alone than equal parts of all did. */
  deeper: number
  link: number
  /** Our system with cash, so that it swings as much as equal parts do. */
  twin: Numbers & { part: number }
  /** Equal parts less our system alone, a year. */
  gap: { yearly: number; low: number; high: number }
}

export interface RandomSplits {
  totals: number[]
  beats: number
  beats_total: number
  middle_total: number
}

export interface Mix {
  label: string
  loss_limit: number
  systems: System[]
  periods: Record<Period, Balances>
  ways: Way[]
  links: Record<Period, (number | null)[][]>
  effect: Record<Period, Effect>
  random: { count: number } & Record<Period, RandomSplits>
}

const both =
  (check: Check): Check =>
  (v) =>
    isObject(v) &&
    PERIODS.every((p) => check((v as Record<string, unknown>)[p]))

/** Every system needs a balance for each date, and every way a part for each system. */
export const isMix: Check = (v) => {
  if (!has("label", "loss_limit", "systems", "periods", "ways")(v)) return false
  const { systems, periods, ways, links, effect, random } = v as Mix
  if (!listOf(has("id", "name", "about", "closed"))(systems)) return false
  const isParts: Check = (parts) =>
    Array.isArray(parts) &&
    parts.length === systems.length &&
    parts.every(Number.isFinite)
  return (
    both((p) => {
      if (!has("dates", "week_ends", "balance")(p)) return false
      const { dates, week_ends, balance } = p as Balances
      return (
        dates.length > 1 &&
        week_ends.length === dates.length &&
        balance.length === systems.length &&
        balance.every((row) => row.length === dates.length)
      )
    })(periods) &&
    listOf(has("id", "name", "about", "parts", "results"))(ways) &&
    ["ours", "equal", "fitted"].every((id) => ways.some((w) => w.id === id)) &&
    ways.every(
      (w) =>
        isParts(w.parts) &&
        (w.yearly === undefined || Object.values(w.yearly).every(isParts))
    ) &&
    both((t) => Array.isArray(t) && t.length === systems.length)(links) &&
    both(has("member_fall", "twin", "gap", "deeper"))(effect) &&
    both(has("totals", "beats", "beats_total"))(random)
  )
}

export const loadMix = () => once<Mix>("lab/mix.json", isMix)
