import { has, isObject, listOf, once, type Check } from "./data"
import { count, percent, plural } from "./format"
import { madeOrLost, ordinal } from "./tuning"

export type TestPeriod = "development" | "final"

export interface Run {
  total_return: number
  largest_fall: number
  trades: number
  win_rate: number | null
  costs: number
  /** It reached the overall loss limit, so it never traded again. */
  closed: boolean
}

export type Runs = Record<TestPeriod, Run>

export type Rule = Runs & { family: string; name: string }

/** Two numbers: practice first, then the final test. */
export type Pair = [practice: number, final: number]

export interface Family {
  id: string
  name: string
  about: string
  rules: number
  middle: Pair
  made: Pair
}

export interface January {
  year: number
  rule: number
  record: number
  made: number
  place: number
  middle: number
  ours: number
}

export interface Luck {
  best: number
  score: number
  luck_middle: number
  luck_95: number
  p: number
  p_alone: number
  p_plain: number
  check: { trials: number; passed: number; passed_plain: number }
}

export interface Textbook {
  label: string
  years: Record<TestPeriod, [first: number, last: number]>
  /** A fall this deep from the highest balance ends the account. */
  loss_limit: number
  families: Family[]
  rules: Rule[]
  outcome: {
    tries: number
    best: number
    its_place: number
    top_ten_made: number
    made: Pair
    middle: Pair
    link: number
  }
  ours: Runs & { place: Pair }
  plain: (Runs & { name: string })[]
  januaries: {
    picks: January[]
    total: number
    ours: number
    middle: number
    best: { rule: number; total: number }
    different_rules: number
    beat_middle: number
    link: number
  }
  luck: Record<TestPeriod, Luck>
  forecasts: { name: string; link: Pair }[]
}

const numbers = (...values: unknown[]) => values.every(Number.isFinite)
const isPair: Check = (v) => Array.isArray(v) && v.length === 2 && numbers(...v)

const isRun: Check = (v) => {
  if (!isObject(v)) return false
  const r = v as Run
  return (
    numbers(r.total_return, r.largest_fall, r.trades, r.costs) &&
    (r.win_rate === null || numbers(r.win_rate)) &&
    typeof r.closed === "boolean"
  )
}
const isRuns: Check = (v) =>
  isObject(v) && isRun((v as Runs).development) && isRun((v as Runs).final)

const isLuck: Check = (v) => {
  if (!has("check")(v)) return false
  const l = v as Luck
  return (
    [l.p, l.p_alone, l.p_plain].every((p) => p >= 0 && p <= 1) &&
    numbers(l.best, l.score, l.luck_middle, l.luck_95) &&
    isObject(l.check) &&
    numbers(l.check.trials, l.check.passed, l.check.passed_plain)
  )
}

/** Every rule needs both periods, and every number that points at a rule must find one. */
export const isTextbook: Check = (v) => {
  if (
    !has("label", "years", "families", "rules", "outcome", "ours")(v) ||
    !has("plain", "januaries", "luck", "forecasts")(v)
  )
    return false
  const t = v as Textbook
  if (
    typeof t.label !== "string" ||
    !listOf(isRuns)(t.rules) ||
    !listOf(has("id", "name", "about", "rules", "middle", "made"))(
      t.families
    ) ||
    !listOf(has("year", "rule", "made", "middle", "ours"))(t.januaries?.picks)
  )
    return false
  const { outcome: o, januaries: j } = t
  const isRule = (i: unknown) =>
    Number.isInteger(i) && t.rules[i as number] !== undefined
  const families = new Set(t.families.map((f) => f.id))
  return (
    isPair(t.years?.development) &&
    isPair(t.years?.final) &&
    numbers(t.loss_limit) &&
    t.rules.every(
      (r) => typeof r.name === "string" && families.has(r.family)
    ) &&
    t.families.every((f) => isPair(f.middle) && isPair(f.made)) &&
    o.tries === t.rules.length &&
    isRule(o.best) &&
    isPair(o.made) &&
    isPair(o.middle) &&
    numbers(o.its_place, o.top_ten_made, o.link) &&
    isRuns(t.ours) &&
    isPair(t.ours.place) &&
    listOf(isRuns)(t.plain) &&
    j.picks.every((p) => isRule(p.rule) && numbers(p.year, p.made, p.middle)) &&
    isRule(j.best?.rule) &&
    numbers(j.total, j.ours, j.middle, j.best.total) &&
    numbers(j.different_rules, j.beat_middle, j.link) &&
    isLuck(t.luck?.development) &&
    isLuck(t.luck?.final) &&
    isRule(t.luck.development.best) &&
    isRule(t.luck.final.best) &&
    listOf(has("name", "link"))(t.forecasts) &&
    t.forecasts.every((f) => isPair(f.link))
  )
}

export const loadTextbook = () =>
  once<Textbook>("lab/textbook.json", isTextbook)

const returnsIn = (t: Textbook, period: TestPeriod) =>
  t.rules.map((rule) => rule[period].total_return)

/** 1 for the best. Equal results share the better place. */
export const placeIn = (t: Textbook, period: TestPeriod, rule: number) =>
  1 +
  returnsIn(t, period).filter((x) => x > t.rules[rule][period].total_return)
    .length

/** Rule numbers, best first. */
export const ranking = (t: Textbook, period: TestPeriod) =>
  t.rules
    .map((_, i) => i)
    .sort(
      (a, b) =>
        t.rules[b][period].total_return - t.rules[a][period].total_return
    )

const cameIn = (place: number, of: number) =>
  place === of ? "last" : ordinal(place)

/** The finding, said first. */
export function textbookTitle({ outcome: o }: Textbook): string {
  return `The best of ${count(o.tries)} rules in practice came ${cameIn(o.its_place, o.tries)} in the final test`
}

export function ruleSentences(t: Textbook, rule: number): string[] {
  const { development: before, final: after, name } = t.rules[rule]
  const said = [
    `${name}: in practice it ${madeOrLost(before.total_return)} and came ${ordinal(placeIn(t, "development", rule))} of ${count(t.rules.length)}.`,
    `In the final test it ${madeOrLost(after.total_return)} and came ${cameIn(placeIn(t, "final", rule), t.rules.length)}.`,
  ]
  const closed = [before.closed && "practice", after.closed && "the final test"]
    .filter(Boolean)
    .join(" and in ")
  if (closed)
    said.push(`It reached our overall loss limit in ${closed}, so it stopped.`)
  return said
}

export const closedIn = (t: Textbook, period: TestPeriod) =>
  t.rules.filter((rule) => rule[period].closed).length

/** How many of the practice top ten made money later. */
export function topTen({ outcome: o }: Textbook): string {
  if (o.top_ten_made === 0)
    return "None of the ten best in practice made money in the final test."
  if (o.top_ten_made === 10)
    return "All ten of the best in practice made money in the final test."
  return `Of the ten best in practice, ${o.top_ten_made} made money in the final test.`
}

/** What a rank correlation says, without the word. */
export function linkWords(link: number): string {
  if (Math.abs(link) < 0.2) return "so practice told us almost nothing"
  return link > 0
    ? "so the good ones in practice tended to stay good"
    : "so the good ones in practice tended to do worse later"
}

export function januaryTitle({ januaries: j }: Textbook): string {
  const verb =
    j.total < j.middle ? "worse" : j.total > j.middle ? "better" : "no better"
  return `Taking the best so far every January did ${verb} than the middle rule`
}

/** How many times the best rule so far was a different one from the year before. */
export const changes = ({ januaries: { picks } }: Textbook) =>
  picks.filter((pick, i) => i > 0 && pick.rule !== picks[i - 1].rule).length

/** 0.166 -> "17 of 100" */
export function outOf100(p: number): string {
  if (p >= 0.995) return "more than 99 of 100"
  if (p < 0.005) return "fewer than 1 of 100"
  return `${Math.round(p * 100)} of 100`
}

export function luckTitle({ luck }: Textbook): string {
  const passed = [luck.development, luck.final].filter((l) => l.p <= 0.05)
  if (passed.length === 0) return "Luck alone can explain the best one"
  return passed.length === 2
    ? "The best one looks better than luck in both tests"
    : "The best one looks better than luck in one test of two"
}

export function luckSentence(t: Textbook, period: TestPeriod): string {
  const { best, p, p_alone } = t.luck[period]
  const where = period === "final" ? "In the final test" : "In practice"
  return `${where}, the steadiest gain came from "${t.rules[best].name}". Had we tried only that rule, luck would do as well in ${outOf100(p_alone)} redrawn histories. But we picked the best of ${count(t.rules.length)}, and the best of ${count(t.rules.length)} lucky rules does as well in ${outOf100(p)}.`
}

/** The learned rules beside the same five votes with nothing learned. */
export function learnedRows(t: Textbook) {
  return t.forecasts.flatMap(({ name, link }) => {
    const runs = [...t.rules, ...t.plain].find((r) => r.name === name)
    return runs ? [{ name, link, runs }] : []
  })
}

export function learnedTitle(t: Textbook): string {
  const learned = t.rules.filter((r) => r.family === "learned")
  const made = learned.filter((r) => r.final.total_return > 0).length
  if (made === 0) return "Learning from the past did not make money either"
  return `Of ${count(learned.length)} rules that learn, ${count(made)} made money in the final test`
}

/** Compare the learned rules with the unlearned one, in both periods. */
export function learnedAnswer(t: Textbook): string {
  const rows = learnedRows(t)
  const plain = rows.find((r) => t.plain.some((p) => p.name === r.name))
  if (!plain) return ""
  const learned = rows.filter((r) => r !== plain)
  const better = (period: TestPeriod) =>
    learned.filter(
      (r) => r.runs[period].total_return > plain.runs[period].total_return
    ).length
  const said = (period: TestPeriod) => {
    const n = better(period)
    if (n === learned.length && n === 2) return "both learned rules did better"
    const who = n === 0 ? "none" : n === learned.length ? "all" : count(n)
    return `${who} of the ${count(learned.length)} learned rules did better`
  }
  return `With equal weights and nothing learned, the same five votes ${madeOrLost(plain.runs.development.total_return)} in practice, and ${said("development")}. In the final test they ${madeOrLost(plain.runs.final.total_return)}, and ${said("final")}.`
}

/** Why the order at the bottom of the final test means little. */
export function lossLimit(t: Textbook): string {
  const closed = closedIn(t, "final")
  if (closed === 0) return ""
  return `${plural(closed, "rule")} fell ${percent(t.loss_limit, 0)} from the highest balance in the final test. That is our overall loss limit, so they stopped for good. The order among them means little.`
}
