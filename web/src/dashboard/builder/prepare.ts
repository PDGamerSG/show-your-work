import type { FixedRules, Market } from "./pack"

/** Amounts for one unit of each currency. They stay the same for every system. */
export interface Prepared {
  /** Usual size of a daily move. */
  vol: Float64Array
  /** The cost to buy or sell one unit. */
  fee: Float64Array
  /** Interest until the next day on one unit bought or sold, after financing. */
  longCarry: Float64Array
  shortCarry: Float64Array
}

/** The higher of two estimates. Each forgets half of what it knows after some days. */
function volatility({ price, days, width }: Market, halfLives: number[]) {
  const highest = new Float64Array(price.length)
  for (const halfLife of halfLives) {
    const decay = 0.5 ** (1 / halfLife)
    for (let j = 0; j < width; j++) {
      let variance = 0
      for (let t = 1; t < days; t++) {
        const i = t * width + j
        const move = (Math.log(price[i]) - Math.log(price[i - width])) ** 2
        variance = t === 1 ? move : decay * variance + (1 - decay) * move
        if (variance > highest[i]) highest[i] = variance
      }
    }
  }
  return highest.map(Math.sqrt)
}

export function prepare(market: Market, rules: FixedRules): Prepared {
  const { price, rate, usdRate, days, width, dates, ordinal } = market
  const size = price.length
  const fee = new Float64Array(size)
  const longCarry = new Float64Array(size)
  const shortCarry = new Float64Array(size)
  const markup = rules.financing_markup_pct
  for (let t = 0; t < days; t++) {
    const early = dates[t] <= rules.early_until ? rules.early_multiplier : 1
    const nights = t + 1 < days ? ordinal[t + 1] - ordinal[t] : 0
    for (let j = 0; j < width; j++) {
      const i = t * width + j
      fee[i] = price[i] * (rules.cost_bp[j] / 10_000) * early
      const unit = (price[i] * nights) / 36_500
      const gap = rate[i] - usdRate[t]
      longCarry[i] = unit * (gap - markup)
      shortCarry[i] = unit * (-gap - markup)
    }
  }
  return {
    vol: volatility(market, rules.vol_half_lives),
    fee,
    longCarry,
    shortCarry,
  }
}
