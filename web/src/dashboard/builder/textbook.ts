import type { Market } from "./pack"
import { change, trailingMean } from "./series"

/** A copy of the signals in src/lab/families.py that a visitor can use. */

export type Every = "week" | "month"

/** True on the first fixing of each week or month, when a rule that ranks looks again. */
export function looks(market: Market, every: Every): boolean[] {
  const unit = (t: number) =>
    every === "month"
      ? market.dates[t].slice(0, 7)
      : // Day 0 was a Thursday, so this counts weeks that start on a Monday.
        Math.floor((market.ordinal[t] + 3) / 7)
  return market.dates.map((_, t) => t === 0 || unit(t) !== unit(t - 1))
}

/** Buy above the average price, sell below it. */
export function average({ price, width }: Market, window: number): Int8Array {
  const usual = trailingMean(price, window, width)
  const vote = new Int8Array(price.length)
  for (let i = 0; i < price.length; i++) {
    let gap = price[i] - usual[i]
    // Quotes have four decimals, so a price can be equal to its average. Rounding then
    // decides the side. Add in the order that Python does, to land on the same one.
    if (Math.abs(gap) < 1e-12 * price[i]) {
      let sum = 0
      for (let back = window - 1; back >= 0; back--)
        sum += price[i - back * width]
      gap = price[i] - sum / window
    }
    vote[i] = gap > 0 ? 1 : gap < 0 ? -1 : 0
  }
  return vote
}

/** The rows of the last `window` days that can still become the highest, kept in order. */
class Extreme {
  private rows: number[] = []
  private from = 0
  private readonly beats: (a: number, b: number) => boolean

  constructor(beats: (a: number, b: number) => boolean) {
    this.beats = beats
  }

  add(values: Float64Array, i: number) {
    while (
      this.rows.length > this.from &&
      !this.beats(values[this.rows[this.rows.length - 1]], values[i])
    )
      this.rows.pop()
    this.rows.push(i)
  }

  read(values: Float64Array, oldest: number): number {
    while (this.rows[this.from] < oldest) this.from++
    return values[this.rows[this.from]]
  }
}

const more = (a: number, b: number) => a > b
const less = (a: number, b: number) => a < b

/** Buy at the highest price of `enter` days, leave at the lowest of half as many. Sells mirror. */
export function breakout(market: Market, enter: number): Int8Array {
  const { price, days, width } = market
  const leave = Math.floor(enter / 2)
  const vote = new Int8Array(price.length)
  for (let j = 0; j < width; j++) {
    const column = new Float64Array(days)
    for (let t = 0; t < days; t++) column[t] = price[t * width + j]
    const [high, nearHigh] = [new Extreme(more), new Extreme(more)]
    const [low, nearLow] = [new Extreme(less), new Extreme(less)]
    let now = 0
    for (let t = 1; t < days; t++) {
      // Only the days before today.
      for (const extreme of [high, nearHigh, low, nearLow])
        extreme.add(column, t - 1)
      const x = column[t]
      if (t >= leave) {
        const out =
          (now > 0 && x <= nearLow.read(column, t - leave)) ||
          (now < 0 && x >= nearHigh.read(column, t - leave))
        if (out) now = 0
      }
      if (t >= enter) {
        if (x >= high.read(column, t - enter)) now = 1
        else if (x <= low.read(column, t - enter)) now = -1
      }
      vote[t * width + j] = now
    }
  }
  return vote
}

/**
 * Buy the `top` highest and sell the `top` lowest, and keep them until the next look.
 * A tie across the border is left out. So is every currency that is not in `inside`.
 */
export function ranked(
  score: Float64Array,
  top: number,
  look: boolean[],
  inside: boolean[]
): Int8Array {
  const width = inside.length
  const vote = new Int8Array(score.length)
  for (let t = 0; t < look.length; t++) {
    const row = t * width
    if (!look[t]) {
      vote.copyWithin(row, row - width, row)
      continue
    }
    const known: number[] = []
    for (let j = 0; j < width; j++)
      if (inside[j] && Number.isFinite(score[row + j])) known.push(j)
    if (known.length < 2 * top) continue
    for (const j of known) {
      let asHigh = -1
      let asLow = -1
      for (const k of known) {
        if (score[row + k] >= score[row + j]) asHigh++
        if (score[row + k] <= score[row + j]) asLow++
      }
      vote[row + j] = Number(asHigh < top) - Number(asLow < top)
    }
  }
  return vote
}

/** What rose most over `back` days scores highest. */
export const strength = (market: Market, back: number) =>
  change(market.price, back, market.width)

/** Interest above the dollar's. An old rate is not known. */
export function interestGap(market: Market): Float64Array {
  const { rate, usdRate, rateFresh, width } = market
  return rate.map((x, i) =>
    rateFresh[i] ? x - usdRate[Math.floor(i / width)] : NaN
  )
}
