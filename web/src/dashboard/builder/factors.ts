import type { FixedRules, Market } from "./pack"
import { above, trailingMean } from "./series"

/** A copy of src/showwork/factors.py. Each gives 1 (buy), -1 (sell) or 0 for every day and currency. */

export const MONTH = 21
export const YEAR = 252

export function trend({ price, width }: Market, months: string): Int8Array {
  const backs = months.split("-").map((n) => Number(n) * MONTH * width)
  const longest = Math.max(...backs)
  const half = backs.length / 2
  const vote = new Int8Array(price.length)
  for (let i = longest; i < price.length; i++) {
    let up = 0
    let down = 0
    for (const back of backs) {
      if (price[i] > price[i - back]) up++
      else if (price[i] < price[i - back]) down++
    }
    vote[i] = up > half ? 1 : down > half ? -1 : 0
  }
  return vote
}

export function carry(market: Market, gap: number): Int8Array {
  const { rate, usdRate, rateFresh, width } = market
  const vote = new Int8Array(rate.length)
  for (let i = 0; i < rate.length; i++) {
    if (!rateFresh[i]) continue
    const reading = rate[i] - usdRate[Math.floor(i / width)]
    vote[i] = above(reading, gap) ? 1 : above(-reading, gap) ? -1 : 0
  }
  return vote
}

export function value(market: Market, percent: number, years: number) {
  const real = market.realRate
  const usual = trailingMean(real, years * YEAR, market.width)
  const limit = percent / 100
  const vote = new Int8Array(real.length)
  for (let i = 0; i < real.length; i++) {
    const gap = real[i] - usual[i]
    vote[i] = above(-gap, limit) ? 1 : above(gap, limit) ? -1 : 0
  }
  return vote
}

/** How large the moves of all nine currencies are now, against the past year. */
export function stormRatio(market: Market, rules: FixedRules): Float64Array {
  const { price, days, width } = market
  const moves = new Float64Array(days).fill(NaN)
  for (let t = 1; t < days; t++) {
    let sum = 0
    for (let j = 0; j < width; j++) {
      const i = t * width + j
      sum += Math.abs(Math.log(price[i]) - Math.log(price[i - width]))
    }
    moves[t] = sum / width
  }
  const short = trailingMean(moves, rules.storm_short)
  const long = trailingMean(moves, rules.storm_long)
  return short.map((x, t) => (long[t] > 0 ? x / long[t] : NaN))
}

/** In a storm, vote against interest. */
export function storm(
  ratio: Float64Array,
  border: number,
  interest: Int8Array
) {
  const width = interest.length / ratio.length
  return interest.map((vote, i) =>
    vote && above(ratio[Math.floor(i / width)], border) ? -vote : 0
  )
}

export function crowd(market: Market, percent: number, weeks: number) {
  const extreme = percent / 100
  const vote = new Int8Array(market.crowd.length)
  market.crowd.forEach((code, i) => {
    if (code === 0) return
    const rank = Math.abs(code) / weeks
    if (code > 0 && above(1 - rank, extreme)) vote[i] = 1
    if (code < 0 && above(rank, extreme)) vote[i] = -1
  })
  return vote
}
