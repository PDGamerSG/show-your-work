import { type Check, has, isObject, listOf, once } from "./data"
import { count, percent, signedPercent } from "./format"

export type Kind = "own" | "hold" | "gain" | "trail"
export type PeriodId = "development" | "final"

/** The yearly average difference from our own exit. The chance is corrected for every comparison. */
export interface Gap {
  difference: number
  low: number
  high: number
  p_holm: number
  verdict: "better" | "worse" | "unsure"
}

export interface Way {
  kind: Kind
  /** Fixings for "hold", a share of the price for "gain" and "trail", 0 for our own exit. */
  size: number
  total_return: number
  largest_fall: number
  trades: number
  win_rate: number | null
  average_win: number | null
  average_loss: number | null
  costs: number
  before_costs: number
  costs_share: number
  holding_share: number
  stopped: number
  asked: number
  not_filled: number
  rounds: number
  against_own: Gap | null
}

/** Our entries held for a fixed time, beside the same entries moved to other days. */
export interface EntryDay {
  hold: number
  trades: number
  ours: number
  random_low: number
  random_middle: number
  random_high: number
  beaten: number
  random_tries: number
  p_holm: number
  p_far_holm: number
}

export interface SellingPeriod {
  start: string
  end: string
  ways: Way[]
  win_rate_link: number
  entry_days: EntryDay[]
}

export interface Selling {
  label: string
  enter_votes: number
  comparisons: number
  entry_day_tests: number
  periods: Record<PeriodId, SellingPeriod>
}

export const PERIODS: [id: PeriodId, name: string][] = [
  ["development", "Practice"],
  ["final", "Final test"],
]

const numbers =
  (...keys: string[]): Check =>
  (v) =>
    isObject(v) &&
    keys.every((key) => Number.isFinite((v as Record<string, unknown>)[key]))

const isGap: Check = (v) =>
  numbers("difference", "low", "high", "p_holm")(v) &&
  ["better", "worse", "unsure"].includes((v as Gap).verdict)

const isWay: Check = (v) => {
  if (
    !numbers("size", "total_return", "largest_fall", "trades", "costs")(v) ||
    !numbers(
      "before_costs",
      "costs_share",
      "holding_share",
      "asked",
      "not_filled"
    )(v) ||
    !has("win_rate", "average_win", "average_loss", "against_own")(v)
  )
    return false
  const way = v as Way
  return way.kind === "own"
    ? way.against_own === null
    : ["hold", "gain", "trail"].includes(way.kind) && isGap(way.against_own)
}

const isPeriod: Check = (v) => {
  if (!has("start", "end", "ways", "entry_days")(v)) return false
  const { ways, entry_days } = v as SellingPeriod
  return (
    numbers("win_rate_link")(v) &&
    listOf(isWay)(ways) &&
    ways[0]?.kind === "own" &&
    listOf(
      numbers("hold", "ours", "beaten", "random_tries", "p_holm", "p_far_holm")
    )(entry_days)
  )
}

/** Both periods must hold the same ways in the same order, so that one pick finds both. */
export const isSelling: Check = (v) => {
  if (!numbers("enter_votes", "comparisons", "entry_day_tests")(v)) return false
  const { label, periods } = v as Selling
  if (typeof label !== "string" || !isObject(periods)) return false
  const { development, final } = periods
  return (
    isPeriod(development) &&
    isPeriod(final) &&
    development.ways.map(idOf).join() === final.ways.map(idOf).join()
  )
}

export const loadSelling = () => once<Selling>("lab/selling.json", isSelling)

export const idOf = (way: Pick<Way, "kind" | "size">) =>
  `${way.kind}-${way.size}`

export const sizeText = (way: Pick<Way, "kind" | "size">) =>
  way.kind === "own"
    ? "Our own exit"
    : way.kind === "hold"
      ? count(way.size)
      : percent(way.size, 0)

/** Short enough for a table on a phone. */
export const shortName = (way: Pick<Way, "kind" | "size">) =>
  ({
    own: "Our own exit",
    hold: `Hold ${count(way.size)}`,
    gain: `Gain of ${percent(way.size, 0)}`,
    trail: `Fall of ${percent(way.size, 0)}`,
  })[way.kind]

/** What the rule does, as a full sentence. */
export const ruleSentence = (way: Pick<Way, "kind" | "size">) =>
  ({
    own: "Sell when our net vote no longer leans the same way.",
    hold: `Sell after ${count(way.size)} ${way.size === 1 ? "fixing" : "fixings"}, whatever our votes say by then.`,
    gain: `Sell once the price has moved ${percent(way.size, 0)} our way. If it never does, use our own exit.`,
    trail: `Sell once the price is ${percent(way.size, 0)} worse than its best since we opened. If that never happens, use our own exit.`,
  })[way.kind]

export const waysIn = (d: Selling, id: string) =>
  PERIODS.map(([period, name]) => {
    const { ways } = d.periods[period]
    return {
      period,
      name,
      own: ways[0],
      way: ways.find((w) => idOf(w) === id) ?? ways[0],
    }
  })

const most = (ways: Way[]) =>
  ways.reduce((a, b) => ((b.win_rate ?? 0) > (a.win_rate ?? 0) ? b : a))

/** Open on the way that won most often in practice. */
export const firstPick = (d: Selling) => idOf(most(d.periods.development.ways))

/** The answer, said first: did any other way clearly beat our own exit? */
export function sellingTitle(d: Selling): string {
  const better = PERIODS.map(
    ([period]) =>
      new Set(
        d.periods[period].ways
          .filter((w) => w.against_own?.verdict === "better")
          .map(idOf)
      )
  )
  const both = [...better[0]].filter((id) => better[1].has(id)).length
  if (both > 0)
    return `${count(both)} other ${both === 1 ? "way" : "ways"} to sell clearly beat ours in both periods`
  if (better[0].size + better[1].size > 0)
    return "No other way to sell clearly beat ours in both periods"
  return "No other way to sell was clearly better than ours"
}

const madeOrLost = (x: number) => {
  const size = percent(Math.abs(x))
  if (size === "0.0%") return "ended level"
  return `${x > 0 ? "made" : "lost"} ${size}`
}

/** Win rate and money in one breath, for one period. */
export function pickSentence(name: string, way: Way, own: Way): string {
  const start = name === "Practice" ? "In practice" : "In the final test"
  if (way.kind === "own")
    return `${start}, it won ${percent(own.win_rate, 0)} of its trades and ${madeOrLost(own.total_return)}.`
  return `${start}, it won ${percent(way.win_rate, 0)} of its trades and ${madeOrLost(way.total_return)}. Ours won ${percent(own.win_rate, 0)} and ${madeOrLost(own.total_return)}.`
}

export function gapSentence(way: Way): string {
  const gap = way.against_own
  if (!gap) return "This is the rule that the others are compared with."
  const range = `The yearly average differs from ours by ${signedPercent(gap.difference, 2)}. The likely range is ${signedPercent(gap.low, 2)} to ${signedPercent(gap.high, 2)}.`
  return {
    unsure: `${range} Luck alone could explain this.`,
    better: `${range} That is better than luck explains.`,
    worse: `${range} That is worse than luck explains.`,
  }[gap.verdict]
}

/** 1 is the most money. Equal results share a place. */
export const moneyPlace = (ways: Way[], way: Way) =>
  1 + ways.filter((w) => w.total_return > way.total_return).length

/** Where the most frequent winner came when we rank by money. */
export function winnerSentence(name: string, { ways }: SellingPeriod): string {
  const way = most(ways)
  const place = moneyPlace(ways, way)
  const rank =
    place === 1
      ? "made the most money of all"
      : `came number ${place} of ${count(ways.length)} by money`
  return `${name === "Practice" ? "In practice" : "In the final test"}, "${shortName(way)}" won most often, ${percent(way.win_rate, 0)} of its trades. It ${madeOrLost(way.total_return)} and ${rank}.`
}

/** Did the most frequent winner also earn more than our own exit? */
export function winRateTitle(d: Selling): string {
  const ahead = PERIODS.filter(([period]) => {
    const { ways } = d.periods[period]
    return most(ways).total_return > ways[0].total_return
  }).length
  if (ahead === PERIODS.length)
    return "The most frequent winner also earned more than ours"
  return ahead === 0
    ? "Winning more often did not mean more money"
    : "Winning more often meant more money in only one period"
}

export const holdsOf = ({ ways }: SellingPeriod) =>
  ways.filter((w) => w.kind === "hold")

/** Costs of the shortest and the longest hold, as a share of the starting balance. */
export function costSentence(name: string, period: SellingPeriod): string {
  const holds = holdsOf(period)
  const short = holds[0]
  const long = holds[holds.length - 1]
  return `${name === "Practice" ? "In practice" : "In the final test"}, holding for ${count(short.size)} fixing cost ${percent(short.costs_share)} of the starting balance in orders and ${percent(short.holding_share)} for holding. Holding for ${count(long.size)} cost ${percent(long.costs_share)} and ${percent(long.holding_share)}.`
}

/** How many of the entry tests pass, with every shift and with only the far ones. */
export function entrySentences(d: Selling): string[] {
  const days = PERIODS.flatMap(([period]) => d.periods[period].entry_days)
  const all = days.filter((x) => x.p_holm <= 0.05).length
  const far = days.filter((x) => x.p_far_holm <= 0.05)
  const inPractice = d.periods.development.entry_days.filter(
    (x) => x.p_far_holm <= 0.05
  ).length
  const passed = (n: number) =>
    n === 0 ? "none" : n === days.length ? "all" : count(n)
  return [
    `Of the ${count(days.length)} tests, ${passed(all)} passed after we corrected for the number of tries.`,
    far.length === all
      ? "The answer is the same if we leave out moves of less than about a year."
      : `If we leave out moves of less than about a year, ${passed(far.length)} passed, ${passed(inPractice)} of them in practice. So the answer depends on how we test, and we do not count it as proof.`,
  ]
}

/** How often the engine did not open what the first table asked for. */
export function filledCount(d: Selling) {
  const ways = PERIODS.flatMap(([period]) => d.periods[period].ways)
  return {
    asked: ways.reduce((n, w) => n + w.asked, 0),
    missed: ways.reduce((n, w) => n + w.not_filled, 0),
  }
}
