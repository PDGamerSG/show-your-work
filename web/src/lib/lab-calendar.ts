import { type Check, has, isObject, listOf, once } from "./data"
import { CURRENCY_NAMES } from "./day"
import { count, percent, plural, signedPercent } from "./format"
import type { Period } from "./types"

export const PERIODS: Period[] = ["development", "final"]
export const PERIOD_WORDS: Record<Period, string> = {
  development: "Practice",
  final: "Final test",
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

/** One currency in one calendar month, over the years of one period. */
export interface Season {
  average: number
  up: number
  years: number
  /** How often luck alone gives an average this clear, for this pair. */
  p: number
  /** The same for the clearest of all pairs. */
  p_all: number
}

export interface Pair {
  currency: string
  month: number
  development: Season
  final: Season
}

export interface Seasons {
  looks: number
  shuffles: number
  cells: Pair[]
  strongest: { currency: string; month: number }
  interesting: number
  interesting_by_luck: number
  luck_gives_as_many: number
  after_correction: number
  kept_sign: number
  stayed: number
  stayed_by_luck: number
  luck_keeps_as_many: number
  link: number
}

export interface Range {
  low: number
  high: number
}

export interface Facts {
  total_return: number
  largest_fall: number
  trades: number
  win_rate: number | null
  costs: number
}

export interface TurnFacts extends Range {
  turn_days: number
  days: number
  turn: number
  other: number
  gap: number
  trade: Facts & { held: [code: string, trades: number][] }
  basket: Range & { yearly_before_costs: number; yearly: number }
}

export type Turn = { first_days: number } & Record<Period, TurnFacts>

export interface Around {
  events: number
  days: number
  moves: Record<string, Range & { average: number }>
}

export type Arm = Facts & { difference: Range & { yearly: number } }

export interface NewsFacts {
  own_changes: number
  dollar_changes: number
  rise: Around
  cut: Around
  quiet_share: number
  opened_on_quiet_days: number
  arms: { ours: Facts; no_new: Arm; closed_too: Arm }
}

export type RateNews = {
  before: number
  ahead: number[]
  wait: number
} & Record<Period, NewsFacts>

export interface CalendarFacts {
  label: string
  periods: Record<Period, [string, string]>
  seasons: Seasons
  turn: Turn
  news: RateNews
}

// The shape of the file.

const numbers =
  (...keys: string[]): Check =>
  (v) =>
    isObject(v) &&
    keys.every((key) => Number.isFinite((v as Record<string, unknown>)[key]))
const all =
  (...checks: Check[]): Check =>
  (v) =>
    checks.every((check) => check(v))
const parts =
  (checks: Record<string, Check>): Check =>
  (v) =>
    isObject(v) &&
    Object.entries(checks).every(([key, check]) =>
      check((v as Record<string, unknown>)[key])
    )
const inBoth = (check: Check) => parts({ development: check, final: check })

const isSeason = numbers("average", "up", "years", "p", "p_all")
const isPair = all(has("currency"), numbers("month"), inBoth(isSeason))
const isSeasons = all(
  numbers(
    "looks",
    "shuffles",
    "interesting",
    "interesting_by_luck",
    "luck_gives_as_many",
    "after_correction",
    "kept_sign",
    "stayed",
    "stayed_by_luck",
    "luck_keeps_as_many",
    "link"
  ),
  parts({
    cells: listOf(isPair),
    strongest: all(has("currency"), numbers("month")),
  }),
  // Every currency needs every month, and the strongest pair is one of them.
  (v) => {
    const s = v as Seasons
    return (
      s.cells.length === s.looks &&
      new Set(s.cells.map((c) => `${c.currency}-${c.month}`)).size ===
        currenciesOf(s).length * MONTHS.length &&
      findPair(s, s.strongest.currency, s.strongest.month) !== undefined
    )
  }
)
const isFacts = numbers("total_return", "largest_fall", "trades", "costs")
const isTurn = all(
  numbers("first_days"),
  inBoth(
    all(
      numbers("turn_days", "days", "turn", "other", "gap", "low", "high"),
      parts({
        trade: all(isFacts, parts({ held: listOf(Array.isArray) })),
        basket: numbers("yearly_before_costs", "yearly", "low", "high"),
      })
    )
  )
)
const isMove = numbers("average", "low", "high")
const isArm = all(
  isFacts,
  parts({ difference: numbers("yearly", "low", "high") })
)
const isNews: Check = (v) => {
  if (!numbers("before", "wait")(v) || !has("ahead")(v)) return false
  const news = v as RateNews
  if (!listOf(Number.isFinite)(news.ahead)) return false
  const isAround = all(
    numbers("events", "days"),
    parts({
      moves: parts(
        Object.fromEntries(windowsOf(news).map(({ key }) => [key, isMove]))
      ),
    })
  )
  return inBoth(
    all(
      numbers(
        "own_changes",
        "dollar_changes",
        "quiet_share",
        "opened_on_quiet_days"
      ),
      parts({
        rise: isAround,
        cut: isAround,
        arms: parts({ ours: isFacts, no_new: isArm, closed_too: isArm }),
      })
    )
  )(news)
}

export const isCalendar: Check = all(
  has("label"),
  parts({
    periods: inBoth(Array.isArray),
    seasons: isSeasons,
    turn: isTurn,
    news: isNews,
  })
)

export const loadCalendar = () =>
  once<CalendarFacts>("lab/calendar.json", isCalendar)

// Reading the file.

/** The currencies in the order of the file. */
export function currenciesOf(s: Seasons): string[] {
  return [...new Set(s.cells.map((cell) => cell.currency))]
}

export const findPair = (s: Seasons, currency: string, month: number) =>
  s.cells.find((c) => c.currency === currency && c.month === month)

/** A pair that looks unlikely to be luck when nobody counts the other pairs. */
export const standsOut = (season: Season) => season.p < 0.05

/** "GBP", 4 -> "the British pound in April" */
export function pairName(currency: string, month: number): string {
  const name = CURRENCY_NAMES[currency] ?? currency
  return `the ${name === "Euro" ? "euro" : name} in ${MONTHS[month - 1]}`
}
export const monthName = (month: number) => MONTHS[month - 1]

const capital = (text: string) => text[0].toUpperCase() + text.slice(1)
const none = (n: number) => (n === 0 ? "none" : count(n))
/** "1.234%" of a year of tries says too much. Whole percents, and a floor. */
const chance = (p: number) => (p < 0.01 ? "less than 1%" : percent(p, 0))

/** 0.0241 -> "+2.4". For a grid or a range whose heading says percent. */
export const points = (x: number, digits = 1) =>
  signedPercent(x, digits).replace("%", "")

/** The end of a range. One that is not zero never shows as zero. */
export function rangeEnd(x: number, digits: number): string {
  const text = points(x, digits)
  return x !== 0 && /^[0.]+$/.test(text) ? points(x, digits + 1) : text
}

export const leavesOutZero = (r: Range) => r.low > 0 || r.high < 0

// The words.

/** The answer to the first question, for the title of the section. */
export function calendarTitle(d: CalendarFacts): string {
  const { interesting, stayed } = d.seasons
  if (interesting === 0) return "No month stood out in practice"
  return stayed === 0
    ? "The months that stood out in practice did not stand out later"
    : `${count(stayed)} of ${plural(interesting, "month")} that stood out in practice also stood out later`
}

const moved = (s: Season) =>
  `${signedPercent(s.average)} on average, and a rise in ${count(s.up)} of ${count(s.years)} years`

/** What the picked pair did in practice, and then later. */
export function pickedSentences(s: Seasons, pair: Pair): string[] {
  const { development: before, final: later } = pair
  const strongest =
    pair.currency === s.strongest.currency && pair.month === s.strongest.month
  const same = Math.sign(before.average) === Math.sign(later.average)
  return [
    `${capital(pairName(pair.currency, pair.month))}${strongest ? ", the strongest of all" : ""}.`,
    `In practice: ${moved(before)}.`,
    `In the final test: ${moved(later)}.`,
    !same
      ? "The direction turned around."
      : Math.abs(later.average) < Math.abs(before.average) / 2
        ? "The direction held, but less than half of the move was left."
        : "The direction held.",
  ]
}

/** Why one strong number among many proves little. */
export function lookedSentence(s: Seasons, pair: Pair): string {
  const { p, p_all } = pair.development
  return `Luck alone makes one pair this clear in ${chance(p)} of tries. But you could choose from ${count(s.looks)} pairs, and luck makes at least one of them this clear in ${chance(p_all)} of tries.`
}

export function seasonsAnswer(s: Seasons): string[] {
  const left = s.cells.filter((cell) => cell.development.p_all < 0.05)
  return [
    `${count(s.interesting)} of ${count(s.looks)} pairs stood out on their own in practice. Luck gives about ${s.interesting_by_luck.toFixed(1)}, and it gives ${count(s.interesting)} or more in ${chance(s.luck_gives_as_many)} of tries.`,
    left.length === 0
      ? `When we correct for having looked at ${count(s.looks)} pairs, none is left.`
      : `When we correct for having looked at ${count(s.looks)} pairs, ${count(left.length)} is left: ${left
          .map(
            (cell) =>
              `${pairName(cell.currency, cell.month)}, with ${signedPercent(cell.development.average)} in practice and ${signedPercent(cell.final.average)} later`
          )
          .join("; ")}.`.replace(
          / is left/,
          left.length === 1 ? " is left" : " are left"
        ),
    `Of the ${count(s.interesting)}, ${none(s.kept_sign)} kept the direction in the final test, and ${none(s.stayed)} stood out again. Luck would give about ${count(s.interesting / 2)} and ${s.stayed_by_luck.toFixed(1)}.`,
  ]
}

export function linkSentence(s: Seasons): string {
  const size = Math.abs(s.link)
  const words =
    size < 0.2
      ? "So the order of the months in practice said almost nothing about the order later"
      : s.link > 0
        ? "So part of the order in practice came back"
        : "So the order in practice partly turned around"
  return `We also ranked all ${count(s.looks)} pairs in both periods. The link between the two lists is ${s.link.toFixed(2).replace("-", "−")}, where 1 is the same order and 0 is no link. ${words}.`
}

export function turnAnswer(t: Turn): string {
  const clear = PERIODS.filter((period) => leavesOutZero(t[period]))
  const higher = PERIODS.filter((period) => t[period].gap > 0)
  const words = [
    "in neither period",
    "in one of the two periods",
    "in both periods",
  ]
  return clear.length === 0
    ? `The average move was higher at the turn ${words[higher.length]}. But both likely ranges include zero, so luck can explain it.`
    : `The likely range leaves out zero ${words[clear.length]}.`
}

export function turnTradeAnswer(t: Turn): string {
  const lost = PERIODS.filter((period) => t[period].trade.total_return < 0)
  return lost.length === 2
    ? "The trade lost money in both periods."
    : lost.length === 1
      ? `The trade lost money in ${PERIOD_IN[lost[0]]} and not in the other period.`
      : "The trade did not lose money in either period."
}
export const PERIOD_IN: Record<Period, string> = {
  development: "practice",
  final: "the final test",
}

/** The basket the engine could really hold. */
export function heldSentence(t: Turn): string {
  const [most, least] = PERIODS.map((period) => t[period].trade.held).map(
    (held) => [held[0], held[held.length - 1]]
  )[1]
  return `Our limits leave no room for nine positions at once, so it held the first currencies in our list more often. In the final test it opened ${plural(most[1], "trade")} in ${most[0]} and ${count(least[1])} in ${least[0]}.`
}

export interface Window {
  key: string
  name: string
}

export const windowsOf = (n: Pick<RateNews, "before" | "ahead">): Window[] => [
  { key: `before_${n.before}`, name: `${n.before} fixings before` },
  { key: "day", name: "The day we see it" },
  ...n.ahead.map((h) => ({
    key: `after_${h}`,
    name: h === 1 ? "Next fixing" : `Next ${h} fixings`,
  })),
]

/** Which moves after the news have a range without zero, and did the other period agree? */
export function newsAnswer(n: RateNews): string {
  const tests = PERIODS.flatMap((period) =>
    (["rise", "cut"] as const).flatMap((side) =>
      n.ahead.map((h) => {
        const other = period === "final" ? "development" : "final"
        const move = n[period][side].moves[`after_${h}`]
        const twin = n[other][side].moves[`after_${h}`]
        return {
          clear: leavesOutZero(move),
          agrees:
            leavesOutZero(twin) &&
            Math.sign(move.average) === Math.sign(twin.average),
          same: Math.sign(move.average) === Math.sign(twin.average),
        }
      })
    )
  )
  const clear = tests.filter((test) => test.clear)
  const luck = `Luck gives about ${(tests.length * 0.05).toFixed(1)}`
  if (clear.length === 0)
    return `All ${count(tests.length)} likely ranges after the news include zero.`
  if (clear.some((test) => test.agrees))
    return `${count(clear.length)} of ${count(tests.length)} likely ranges after the news leave out zero, some of them in both periods. ${luck}.`
  const same = clear.filter((test) => test.same).length
  return `${count(clear.length)} of ${count(tests.length)} likely ranges after the news leave out zero. ${luck}. None of them did so in both periods, and ${none(same)} had the same direction in the other period.`
}

export const ARMS = [
  ["ours", "Our system"],
  ["no_new", "Open nothing new"],
  ["closed_too", "Close as well"],
] as const

export function armsAnswer(n: RateNews): string {
  const arms = PERIODS.flatMap((period) => [
    n[period].arms.no_new,
    n[period].arms.closed_too,
  ])
  const worse = arms.filter((arm) => arm.difference.yearly < 0).length
  const clear = arms.filter((arm) => leavesOutZero(arm.difference)).length
  const first =
    worse === arms.length
      ? "Waiting did not help. Both versions did worse than our system in both periods."
      : worse === 0
        ? "Both versions did better than our system in both periods."
        : `The versions did worse than our system in ${count(worse)} of ${count(arms.length)} comparisons.`
  return `${first} ${
    clear === 0
      ? "But every likely range includes zero, so luck can explain the differences."
      : `${count(clear)} of ${count(arms.length)} likely ranges leave out zero.`
  }`
}
