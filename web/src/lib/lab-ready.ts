import { has, isObject, listOf, once, type Check } from "./data"
import { count, date, percent, signedPercent } from "./format"

export type State = "met" | "not met" | "not started"
export type Group = "evidence" | "machinery" | "owner"

export interface CheckRow {
  id: string
  group: Group
  check: string
  see: string
  /** A section of this page, or null when it is not on the page. */
  link: string | null
  state: State
  now: string
}

export type ZoneId = "below" | "low" | "middle" | "high" | "above"

export interface Zone {
  id: ZoneId
  name: string
  means: string
}

export interface Spread {
  lowest: number
  lower: number
  middle: number
  upper: number
  highest: number
  /** How many of them lost money. */
  lost: number
  count: number
}

export interface TestedYear {
  year: number
  period: string
  return: number
  fixings: number
}

export interface ReadyFacts {
  label: string
  written: string
  met: number
  rows: CheckRow[]
  years: TestedYear[]
  short_year: {
    year: number
    until: string
    fixings: number
    usual: [number, number]
    highest_without: number
  }
  band: Spread
  rolling: Spread & { length: number }
  zones: Zone[]
  no_skill: { inside: number; tries: number }
  record: {
    sharpe: number
    chance: number
    years: number
    after_one_year: number
  }
  stops: string[]
}

export const STATES: Record<State, { word: string; passed: boolean | null }> = {
  met: { word: "Met", passed: true },
  "not met": { word: "Not met", passed: false },
  "not started": { word: "Not started", passed: null },
}

export const GROUPS: [Group, string][] = [
  ["evidence", "The evidence"],
  ["machinery", "The machinery"],
  ["owner", "The owner's own steps"],
]

const ZONE_IDS: ZoneId[] = ["below", "low", "middle", "high", "above"]
const MARKS = ["lowest", "lower", "middle", "upper", "highest"] as const

const numbers =
  (...keys: string[]): Check =>
  (v) =>
    isObject(v) &&
    keys.every((key) => Number.isFinite((v as Record<string, unknown>)[key]))

/** The five marks must be in order, or a year could land in two zones. */
const isSpread: Check = (v) => {
  if (!numbers(...MARKS, "lost", "count")(v)) return false
  const marks = MARKS.map((mark) => (v as Spread)[mark])
  return marks.every((mark, i) => i === 0 || marks[i - 1] <= mark)
}

const isRow: Check = (v) => {
  if (!has("id", "check", "see", "link", "now")(v)) return false
  const row = v as CheckRow
  return (
    Object.hasOwn(STATES, row.state) &&
    GROUPS.some(([group]) => group === row.group)
  )
}

export const isReady: Check = (v) => {
  if (!has("label", "written", "rows", "years", "zones", "stops")(v))
    return false
  const d = v as ReadyFacts
  return (
    listOf(isRow)(d.rows) &&
    d.met === d.rows.filter((row) => row.state === "met").length &&
    listOf(numbers("year", "return", "fixings"))(d.years) &&
    d.years.length > 0 &&
    isSpread(d.band) &&
    isSpread(d.rolling) &&
    numbers("length")(d.rolling) &&
    listOf(has("id", "name", "means"))(d.zones) &&
    ZONE_IDS.every((id, i) => d.zones[i]?.id === id) &&
    numbers("year", "fixings", "highest_without")(d.short_year) &&
    has("until", "usual")(d.short_year) &&
    numbers("inside", "tries")(d.no_skill) &&
    numbers("sharpe", "chance", "years", "after_one_year")(d.record) &&
    listOf((stop) => typeof stop === "string")(d.stops)
  )
}

export const loadReady = () => once<ReadyFacts>("lab/ready.json", isReady)

/** The answer, said first. */
export function readyTitle(d: ReadyFacts): string {
  const all = d.rows.length
  return d.met === all
    ? `All ${count(all)} checks are met today`
    : `Not ready for real money: ${count(d.met)} of ${count(all)} checks are met`
}

/** The same edges as `zone` in src/lab/ready.py. */
export function zoneOf(value: number, band: Spread): ZoneId {
  if (value < band.lowest) return "below"
  if (value < band.lower) return "low"
  if (value <= band.upper) return "middle"
  if (value <= band.highest) return "high"
  return "above"
}

/** What a made-up next year would mean, beside the tested years. */
export function readYear(d: ReadyFacts, value: number) {
  const worse = d.years.filter((y) => y.return < value).length
  const zone = d.zones[ZONE_IDS.indexOf(zoneOf(value, d.band))]
  const beside =
    worse === 0
      ? `All ${count(d.years.length)} tested years did better.`
      : worse === d.years.length
        ? `All ${count(worse)} tested years did worse.`
        : `${count(worse)} of ${count(d.years.length)} tested years did worse.`
  return { zone, beside }
}

/** The end of the line, in whole percent. Every tested year fits, with room on both sides. */
export function reach({ band }: ReadyFacts): number {
  const far = Math.max(Math.abs(band.lowest), Math.abs(band.highest)) * 100
  return Math.max(10, Math.ceil(far) + 2)
}

export function lostSentence({ band }: ReadyFacts): string {
  return `${count(band.lost)} of ${count(band.count)} tested years lost money, and the middle year made ${signedPercent(band.middle)}.`
}

export function shortYearSentence({ short_year: s }: ReadyFacts): string {
  return `${s.year} is not a full year. It stops on ${date(s.until)}, after ${count(s.fixings)} daily prices. The other years have ${count(s.usual[0])} to ${count(s.usual[1])}. Without it, the highest year is ${signedPercent(s.highest_without)}.`
}

export function noSkillSentence({ no_skill: n }: ReadyFacts): string {
  return `We made ${count(n.tries)} years with the same daily swings and no average gain. ${percent(n.inside, 0)} of them landed inside the band too.`
}

export function newLowSentence({ band }: ReadyFacts): string {
  return `A year outside the band can also be chance. If nothing changed, the next year still has about 1 chance in ${count(band.count + 1)} of being the lowest one.`
}

export function recordSentence({ record: r }: ReadyFacts): string {
  return `Take a good system, with a Sharpe ratio of ${r.sharpe} chosen in advance. That means its average yearly gain is ${r.sharpe} times its usual yearly swing. It needs about ${count(r.years)} years of record before its chance of passing a test for luck reaches ${percent(r.chance, 0)}. After one year the chance is about ${percent(r.after_one_year, 0)}.`
}
