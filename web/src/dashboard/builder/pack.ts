import { has, isObject, listOf, once, type Check } from "@/lib/data"
import type { Period } from "@/lib/types"
import type { Settings } from "./settings"

interface Changes<T> {
  rows: number[]
  values: T[]
}

export interface Outcome {
  total_return: number
  largest_fall: number
  trades: number
  wins: number
  costs: number
  months_hit: number
  half_size_days: number
  closed_days: number
  reasons: Record<string, number>
  trades_key: number
  average_balance: number
  days: number[]
  balances: number[]
}

/** The rules that no control changes. */
export interface FixedRules {
  cost_bp: number[]
  early_multiplier: number
  early_until: string
  financing_markup_pct: number
  stress_gap: number[]
  vol_half_lives: number[]
  storm_short: number
  storm_long: number
  crowd_weeks: number
  limits: {
    min_room: number
    cooloff_days: number
    daily_loss: number
    monthly_loss: number
    halve_drawdown: number
    flat_drawdown: number
    flat_days: number
    recover_days: number
    recover_gain: number
    retire_drawdown: number
  }
  target_monthly: number
}

export interface Start {
  name: string
  about: string
  settings: Partial<Settings>
}

/** lab/pack.json, written by src/lab/pack.py. */
export interface Pack {
  label: string
  currencies: string[]
  periods: Record<Period, [first: number, stop: number]>
  ours: Settings
  starts: Start[]
  rules: FixedRules
  market: {
    first: string
    gaps: number[]
    quotes: { digits: number; steps: number[] }[]
    usd_rate: Changes<number>
    rates: Changes<number | null>[]
    rate_fresh: Changes<number>[]
    consumer_prices: Changes<number>[]
    crowd: Changes<number>[]
  }
  checks: ({
    name: string
    settings: Partial<Settings>
  } & Record<Period, Outcome>)[]
}

export interface Market {
  /** How many fixings, and how many currencies. */
  days: number
  width: number
  dates: string[]
  /** Days since 1970, so two dates can be subtracted. */
  ordinal: Int32Array
  /** Tables run day by day: the value of currency j on day t is at t * width + j. */
  price: Float64Array
  rate: Float64Array
  usdRate: Float64Array
  rateFresh: Uint8Array
  /** The log of the price after inflation. Up means the currency is dearer. */
  realRate: Float64Array
  /** Weeks in the past with a smaller crowd, with the sign of the latest change. 0 is no vote. */
  crowd: Int16Array
}

const DAY = 86_400_000

const isChanges = (days: number): Check => {
  return (v) => {
    if (!has("rows", "values")(v)) return false
    const { rows, values } = v as Changes<unknown>
    return (
      Array.isArray(rows) &&
      Array.isArray(values) &&
      rows.length === values.length &&
      rows[0] === 0 &&
      rows.every((row, i) => row < days && (i === 0 || row > rows[i - 1]))
    )
  }
}

export const isPack: Check = (v) => {
  if (!has("label", "currencies", "periods", "ours", "starts")(v)) return false
  if (!has("rules", "market", "checks")(v)) return false
  const { currencies, periods, market, starts, rules } = v as Pack
  if (!Array.isArray(currencies) || !Array.isArray(market?.gaps)) return false
  const days = market.gaps.length
  const each = (list: unknown, check: Check) =>
    listOf(check)(list) && (list as unknown[]).length === currencies.length
  return (
    isObject(periods) &&
    [periods.development, periods.final].every(
      (range) =>
        Array.isArray(range) &&
        range[0] > 0 &&
        range[0] < range[1] &&
        range[1] <= days
    ) &&
    listOf(has("name", "about", "settings"))(starts) &&
    has("limits", "cost_bp", "stress_gap")(rules) &&
    each(
      market.quotes,
      (q) =>
        has("digits", "steps")(q) &&
        (q as { steps: unknown[] }).steps.length === days
    ) &&
    isChanges(days)(market.usd_rate) &&
    [
      market.rates,
      market.rate_fresh,
      market.consumer_prices,
      market.crowd,
    ].every((list) => each(list, isChanges(days)))
  )
}

export const loadPack = () => once<Pack>("lab/pack.json", isPack)

/** Write a column that is stored as its changes back into one value a day. */
function fill(
  into: { [at: number]: number },
  changes: Changes<number | null>,
  days: number,
  width = 1,
  j = 0
) {
  let next = 0
  let value = NaN
  for (let t = 0; t < days; t++) {
    if (changes.rows[next] === t) value = changes.values[next++] ?? NaN
    into[t * width + j] = value
  }
}

export function openMarket(pack: Pack): Market {
  const { market } = pack
  const days = market.gaps.length
  const width = pack.currencies.length
  const size = days * width

  const ordinal = new Int32Array(days)
  let day = Date.parse(`${market.first}T00:00:00Z`) / DAY
  market.gaps.forEach((gap, t) => {
    day += gap
    ordinal[t] = day
  })
  const dates = Array.from(ordinal, (n) =>
    new Date(n * DAY).toISOString().slice(0, 10)
  )

  // A whole number divided by 100 is the same number that Python reads from "1.23".
  // So every price here is equal to the last bit.
  const price = new Float64Array(size)
  const dollars = new Float64Array(days)
  market.quotes.forEach(({ digits, steps }, j) => {
    const scale = 10 ** digits
    let whole = 0
    for (let t = 0; t < days; t++) {
      whole += steps[t]
      const quote = whole / scale
      if (j === 0) dollars[t] = quote
      price[t * width + j] = j === 0 ? quote : dollars[t] / quote
    }
  })

  const rate = new Float64Array(size)
  const usdRate = new Float64Array(days)
  const rateFresh = new Uint8Array(size)
  const realRate = new Float64Array(size)
  const crowd = new Int16Array(size)
  fill(usdRate, market.usd_rate, days)
  for (let j = 0; j < width; j++) {
    fill(rate, market.rates[j], days, width, j)
    fill(rateFresh, market.rate_fresh[j], days, width, j)
    fill(realRate, market.consumer_prices[j], days, width, j)
    fill(crowd, market.crowd[j], days, width, j)
  }
  for (let i = 0; i < size; i++) realRate[i] += Math.log(price[i])
  return {
    days,
    width,
    dates,
    ordinal,
    price,
    rate,
    usdRate,
    rateFresh,
    realRate,
    crowd,
  }
}
