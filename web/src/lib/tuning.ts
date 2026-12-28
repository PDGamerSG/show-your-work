import { percent } from "./format"
import type { Knob, Tuning } from "./types"

type Value = Knob["values"][number]

const FIXINGS_A_MONTH = 21
const short = (x: number) => `${Number((x * 100).toFixed(1))}%`

/** Plain words for each setting in rules.toml. */
export const KNOB_TEXT: Record<
  string,
  { name: string; question: string; label: (value: number) => string }
> = {
  "trend.lookbacks": {
    name: "Trend",
    question: "How far back may it look?",
    label: (fixings) => `${fixings / FIXINGS_A_MONTH} months`,
  },
  "carry.min_gap_pct": {
    name: "Carry",
    question: "How big must the interest gap be?",
    label: (gap) => `${gap.toFixed(2)}%`,
  },
  "value.min_gap": {
    name: "Value",
    question: "How cheap or dear must a currency be?",
    label: short,
  },
  "storm.ratio": {
    name: "Storm",
    question: "How much wilder than normal is a storm?",
    label: (ratio) => `${ratio} times`,
  },
  "crowd.extreme_pct": {
    name: "Crowd",
    question: "How extreme must a crowded bet be?",
    label: (level) => `Top ${short(1 - level)}`,
  },
  "decision.enter_votes": {
    name: "Votes",
    question: "How many votes ahead before we trade?",
    label: (votes) => (votes === 1 ? "1 vote" : `${votes} votes`),
  },
}

/** Trend has three periods. The longest one names the choice. */
export const knobLabel = (setting: string, value: Value) =>
  KNOB_TEXT[setting].label(Array.isArray(value) ? Math.max(...value) : value)

/** Which position each knob is in. Mixes are counted like a number, last knob fastest. */
export function positions(knobs: Knob[], mix: number): number[] {
  return knobs.reduceRight<number[]>((found, { values }) => {
    found.unshift(mix % values.length)
    mix = Math.floor(mix / values.length)
    return found
  }, [])
}

/** The number of the mix after one knob is turned. */
export function turn(
  knobs: Knob[],
  mix: number,
  knob: number,
  to: number
): number {
  const now = positions(knobs, mix)
  now[knob] = to
  return knobs.reduce((n, { values }, i) => n * values.length + now[i], 0)
}

/** The mixes that differ from this one by one step of one knob. */
export function nextTo(knobs: Knob[], mix: number): number[] {
  return positions(knobs, mix).flatMap((at, knob) =>
    [at - 1, at + 1]
      .filter((to) => to >= 0 && to < knobs[knob].values.length)
      .map((to) => turn(knobs, mix, knob, to))
  )
}

/** 1 for the best. Equal results share the better place. */
export const place = (values: number[], mix: number) =>
  1 + values.filter((value) => value > values[mix]).length

export const best = (values: number[]) => values.indexOf(Math.max(...values))

export const lost = (values: number[]) => values.filter((v) => v < 0).length

/** 13 -> "13th" */
export function ordinal(n: number): string {
  const teens = n % 100 >= 11 && n % 100 <= 13
  const end = teens ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")
  return `${n}${end}`
}

/** 0.156 -> "made 15.6%" */
export function madeOrLost(x: number): string {
  const size = percent(Math.abs(x))
  if (size === "0.0%") return "ended level"
  return `${x > 0 ? "made" : "lost"} ${size}`
}

/** Did mixes that made money in practice do so again? */
export function carriedOver({ development, final }: Tuning) {
  const count = (inPractice: (x: number) => boolean) => {
    const later = final.returns.filter((_, i) =>
      inPractice(development.returns[i])
    )
    return { mixes: later.length, made: later.filter((x) => x > 0).length }
  }
  return { winners: count((x) => x > 0), others: count((x) => x <= 0) }
}

export const middle = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  const half = Math.floor(sorted.length / 2)
  return sorted.length % 2
    ? sorted[half]
    : (sorted[half - 1] + sorted[half]) / 2
}

/** The chart as a few rows: mixes sorted by practice result and cut into equal groups. */
export function groups({ development, final }: Tuning, parts = 5) {
  const order = development.returns
    .map((_, i) => i)
    .sort((a, b) => development.returns[b] - development.returns[a])
  return Array.from({ length: parts }, (_, part) => {
    const mixes = order.slice(
      Math.round((part * order.length) / parts),
      Math.round(((part + 1) * order.length) / parts)
    )
    const later = mixes.map((i) => final.returns[i])
    return {
      mixes: mixes.length,
      practice: middle(mixes.map((i) => development.returns[i])),
      final: middle(later),
      made: later.filter((x) => x > 0).length,
    }
  })
}
