import { count, percent } from "./format"
import type { Dollar, Num } from "./types"

const PARTS: [number, string][] = [
  [1 / 2, "About half"],
  [3 / 5, "About three-fifths"],
  [2 / 3, "About two-thirds"],
  [3 / 4, "About three-quarters"],
  [4 / 5, "About four-fifths"],
  [9 / 10, "About nine-tenths"],
  [1, "Nearly all"],
]

/** A share of a half or more, in words. The nearest one wins. */
export function inWords(share: number): string {
  const gap = ([part]: [number, string]) => Math.abs(part - share)
  return PARTS.reduce((a, b) => (gap(b) < gap(a) ? b : a))[1]
}

export function headline(share: Num): string {
  if (share === null) return "One bet or many?"
  if (share < 0.5)
    return "Most of the daily ups and downs were not a bet on the dollar."
  return `${inWords(share)} of the daily ups and downs were one bet: the dollar.`
}

/** What the coin result means for ours. */
export function coinNote(d: Dollar): string {
  const { share, random_share: coin, random_low: low, random_high: high } = d
  if (share === null || coin === null || low === null || high === null)
    return ""
  if (share < low)
    return `A coin would give ${percent(coin, 0)}. Our trades leaned on the dollar less than that.`
  if (share <= high)
    return `A coin would give about the same, ${percent(coin, 0)}, because every trade has the dollar on the other side.`
  const tries = d.random_as_high
    ? `Only ${count(d.random_as_high)} of ${count(d.random_tries)} coin tries came out as high.`
    : `None of ${count(d.random_tries)} coin tries came out as high.`
  return `Every trade has the dollar on the other side, so even a coin gives ${percent(coin, 0)}. The rest is ours: our trades often pointed the same way. ${tries}`
}

const ENOUGH_DAYS = 20
const NUMBERS = "one two three four five six seven eight nine".split(" ")

/** Follows the dollar's share from the fewest open positions to the most, leaving out rare days. */
export function growthNote(groups: Dollar["by_count"]): string {
  const usual = groups.filter((g) => g.days >= ENOUGH_DAYS)
  if (usual.length < 2) return "There are too few days to compare."
  const few = usual[0]
  const many = usual[usual.length - 1]
  const top = usual.reduce((a, b) => (b.share > a.share ? b : a))
  const open = (n: number) => `${NUMBERS[n - 1]} ${n === 1 ? "is" : "are"}`
  const start = `When ${open(few.positions)} open, the dollar is usually ${percent(few.share, 0)} of the risk.`
  const then = (g: typeof few) =>
    `When ${open(g.positions)} open, it is ${percent(g.share, 0)}.`
  if (top === few) return `Yes, somewhat. ${start} ${then(many)}`
  if (top === many) return `No. ${start} ${then(many)}`
  return `Mostly not. ${start} ${then(top)} It falls after that, to ${percent(many.share, 0)} with ${NUMBERS[many.positions - 1]} open, on only ${count(many.days)} days.`
}
