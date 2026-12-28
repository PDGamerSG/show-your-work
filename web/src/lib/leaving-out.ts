import { CURRENCY_NAMES } from "./day"
import { count, money, plural, signedPercent } from "./format"
import { madeOrLost } from "./tuning"
import type { LeavingOut } from "./types"

/** 1 for a gain, -1 for a loss, 0 for level. */
const side = (x: number) => Math.sign(Number(x.toFixed(4)))

/** "EUR" -> "the euro" */
export function theCurrency(code: string): string {
  const name = CURRENCY_NAMES[code] ?? code
  return `the ${name === "Euro" ? "euro" : name}`
}

/** The answer, said first: does leaving out one thing turn the result around? */
export function leavingTitle(d: LeavingOut): string {
  const result = side(d.whole.total_return)
  if (d.trades.count === 0 || result === 0) return "There is nothing to explain"
  const what = result > 0 ? "profit" : "loss"
  const turned = [
    ...d.currencies
      .filter((row) => side(row.total_return) !== result)
      .map((row) => theCurrency(row.currency)),
    ...d.years
      .filter((row) => side(row.yearly) !== result)
      .map((row) => String(row.year)),
  ]
  return turned.length === 0
    ? `No single currency or year explains the ${what}`
    : `The ${what} is gone without ${turned.join(", or without ")}`
}

/** The lowest and the highest, so that nobody sees only the kindest one. */
export function fromTo(values: number[], digits = 1): string {
  const low = Math.min(...values)
  const high = Math.max(...values)
  return `between ${signedPercent(low, digits)} and ${signedPercent(high, digits)}`
}

export const includesZero = (r: { low: number; high: number }) =>
  r.low <= 0 && r.high >= 0

/** What the likely ranges say, over every year that was left out. */
export function yearsAnswer(d: LeavingOut): string {
  const clear = d.years.filter((row) => !includesZero(row))
  if (clear.length === 0)
    return "The likely range includes zero whichever year is left out. So luck alone could still explain the result."
  const names = clear.map((row) => row.year).join(", ")
  return `The likely range leaves out zero only without ${names}. That one was found by trying every year, so it proves nothing.`
}

export function currencySentence(d: LeavingOut, code: string | null): string {
  const { whole } = d
  const all = `it ${madeOrLost(whole.total_return)}`
  const row = d.currencies.find((r) => r.currency === code)
  if (!row)
    return `With all ${count(d.currencies.length)} currencies, ${all} in ${plural(whole.trades, "trade")}.`
  return `Without ${theCurrency(row.currency)}, it ${madeOrLost(row.total_return)} in ${plural(row.trades, "trade")}. With all ${count(d.currencies.length)}, ${all}.`
}

export function yearSentence(d: LeavingOut, year: string | null): string {
  const row = d.years.find((r) => String(r.year) === year)
  const { yearly, low, high } = row ?? d.whole
  const zero = includesZero({ low, high })
    ? "which includes zero"
    : "which leaves out zero"
  return `${row ? `Without ${row.year}` : "With every year"}, the yearly average is ${signedPercent(yearly, 2)}. The likely range is ${signedPercent(low, 2)} to ${signedPercent(high, 2)}, ${zero}.`
}

const madeMoney = (x: number) =>
  `${x < 0 ? "lost" : "made"} ${money(Math.abs(x))}`

/** A profit can hang on a few trades. A loss cannot, so it gets its own sentences. */
export function tradesAnswer({ trades: t }: LeavingOut): string[] {
  const few = count(t.left_out)
  if (t.make_up_profit === null)
    return [
      `All ${count(t.count)} trades together ${madeMoney(t.net)}, so there is no profit to share out.`,
      `Without its ${few} worst trades, it would have ${madeMoney(t.without_worst)}. Without its ${few} best as well, it would have ${madeMoney(t.without_both)}.`,
    ]
  const best =
    t.make_up_profit === 1
      ? `The best of ${count(t.count)} trades alone makes up`
      : `The ${count(t.make_up_profit)} best of ${count(t.count)} trades add up to`
  return [
    `Partly. ${best} the whole profit.`,
    `Without the ${few} best, it would have ${madeMoney(t.without_best)}. But that keeps every bad trade, so it is not a fair test. Without the ${few} best and the ${few} worst, it would have ${madeMoney(t.without_both)}.`,
  ]
}
