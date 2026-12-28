import { FACTORS } from "@/lib/day"
import { date, percent, plural } from "@/lib/format"
import type { Facts } from "./facts"
import type { Luck } from "./luck"
import type { FixedRules, Pack } from "./pack"
import type { Try } from "./session"
import {
  CHOICES,
  keyOf,
  readSettings,
  type RANGES,
  type Settings,
  type SignalId,
} from "./settings"

const ourName = (id: SignalId) => FACTORS.find((f) => f.id === id)?.name ?? id

/** Each signal with one plain sentence. */
export const SIGNAL_WORDS: Record<SignalId, { name: string; about: string }> = {
  trend: {
    name: ourName("trend"),
    about: "Buy what rose over most of these times, sell what fell.",
  },
  carry: {
    name: ourName("carry"),
    about: "Buy what pays more interest than the dollar, sell what pays less.",
  },
  value: {
    name: ourName("value"),
    about: "Buy what is cheap against its own past after inflation.",
  },
  storm: {
    name: ourName("storm"),
    about: "When all prices jump more than usual, vote against high interest.",
  },
  crowd: {
    name: ourName("crowd"),
    about: "When a one-sided crowd of traders starts to leave, go with them.",
  },
  average: {
    name: "Price against average",
    about: "Buy above the average price of the past days, sell below it.",
  },
  breakout: {
    name: "New highs and lows",
    about: "Buy a new high, sell a new low, leave at half as many days.",
  },
  losers: {
    name: "Recent losers",
    about: "Buy what fell most, sell what rose most.",
  },
  strong: {
    name: "Strongest against weakest",
    about: "Buy what rose most, sell what rose least. Look again each month.",
  },
  interest: {
    name: "Interest rank",
    about: "Buy the highest interest rates, sell the lowest.",
  },
}

type Word = { name: string; show: (x: number) => string }
const days = (x: number) => plural(x, "day")
const share = (x: number) => `${x}%`

/** The name of each slider, and how its value reads. */
export const SETTING_WORDS: Record<keyof typeof RANGES, Word> = {
  carry: { name: "Smallest gap", show: (x) => `${x.toFixed(2)}%` },
  value: { name: "Cheap or dear by", show: share },
  valueYears: { name: "Against the past", show: (x) => plural(x, "year") },
  storm: { name: "Moves above usual", show: (x) => `${x.toFixed(1)} times` },
  crowd: { name: "Crowd larger than", show: (x) => `${x}% of past` },
  average: { name: "Average of", show: days },
  breakout: { name: "High or low of", show: days },
  losersTop: { name: "Each way", show: String },
  strongTop: { name: "Each way", show: String },
  interest: { name: "Each way", show: String },
  enter: { name: "Votes to open", show: (x) => `${x} or more` },
  leave: {
    name: "Close when votes fall to",
    show: (x) => String(x).replace("-", "−"),
  },
  loss: { name: "Planned loss", show: (x) => `${x.toFixed(1)}%` },
  stop: { name: "Stop distance", show: (x) => `${x} moves` },
  jump: { name: "Loss in a jump", show: (x) => `${x.toFixed(1)}%` },
  cap: { name: "Largest position", show: share },
  gross: { name: "All positions", show: share },
  net: { name: "One side of the dollar", show: share },
  cost: { name: "Costs", show: (x) => (x === 1 ? "Ours" : `${x} times`) },
}

const same = (a: unknown, b: unknown) => String(a) === String(b)

/** A system in a few words: its signals, then what differs from ours. */
export function describe(s: Settings, pack: Pack): string {
  const { ours, starts } = pack
  const key = keyOf(s, ours)
  const start = starts.find(
    (one) => keyOf({ ...ours, ...one.settings }, ours) === key
  )
  if (start) return start.name
  const changed = readSettings(new URLSearchParams(key), ours, pack.currencies)
  const signals = same(s.on, ours.on)
    ? "Our five"
    : s.on.map((id) => SIGNAL_WORDS[id].name).join(", ") || "No signals"
  const rest = Object.keys(SETTING_WORDS)
    .filter((k) => !same(changed[k as "enter"], ours[k as "enter"]))
    .map((k) => {
      const { name, show } = SETTING_WORDS[k as "enter"]
      return `${name.toLowerCase()} ${show(s[k as "enter"]).toLowerCase()}`
    })
  for (const k of ["trend", "losers", "strong"] as const)
    if (!same(changed[k], ours[k]))
      rest.push(CHOICES[k].find((c) => same(c.value, s[k]))!.name.toLowerCase())
  if (s.out.length) rest.push(`without ${s.out.join(", ")}`)
  return [signals, ...rest].join(" · ")
}

export const score = (x: number) => {
  const text = Math.abs(x).toFixed(2)
  return x < 0 && Number(text) !== 0 ? `−${text}` : text
}

/** What happened, in one or two sentences. Also for the runs where nothing did. */
export function resultSentence(s: Settings, facts: Facts): string {
  if (s.on.length === 0)
    return "Every signal is off, so nothing can trade. Switch one on."
  if (facts.trades === 0)
    return s.enter > s.on.length
      ? `It needs ${plural(s.enter, "vote")} to open, and only ${plural(s.on.length, "signal")} can vote. So it never trades.`
      : "It never traded. No currency got enough votes, or no order was allowed."
  if (facts.retired)
    return `The account was stopped for good on ${date(facts.retired)}. It had fallen too far below its highest balance.`
  const { stop = 0 } = facts.reasons
  const paused = facts.closedDays
    ? ` A large loss closed every position for ${plural(facts.closedDays, "day")}.`
    : ""
  return `${plural(stop, "trade")} ended at the stop. It traded at half size on ${plural(facts.halfSizeDays, "day")} after losses.${paused}`
}

/** The limits that no control changes. */
export function limitsSentence({ limits }: FixedRules): string {
  const p = (x: number) => percent(x, 1).replace(".0%", "%")
  return (
    `After a stop, no new position in that currency for ${limits.cooloff_days} days. ` +
    `No new positions for a day after a loss of ${p(limits.daily_loss)}, or for the rest of a month after ${p(limits.monthly_loss)}. ` +
    `Half size at ${p(limits.halve_drawdown)} below the top, a pause at ${p(limits.flat_drawdown)}, and the end at ${p(limits.retire_drawdown)}.`
  )
}

export const luckTitle = ({ tries }: Luck) =>
  tries === 1 ? "1 try so far" : `${plural(tries, "try", "tries")} so far`

/** `spread` is how far from 0 the score of one system with no skill usually lands. */
export function luckSentences(
  { tries, mark, past }: Luck,
  best: Try,
  spread: number
): string {
  if (mark === null)
    return `One good score proves nothing: luck alone moves the score of one system by about ${spread.toFixed(2)} up or down. The luck mark needs 2 tries. If somebody sent you this system, the address does not show how many tries they made.`
  const yours = `Your best of ${tries} scored ${score(best.score)}, and the mark is ${score(mark)}.`
  return score(best.score) === score(mark) || best.score <= mark
    ? `${yours} It does not beat the mark. The best of so many lucky systems would score higher on average.`
    : `${yours} It beats the mark. That proves nothing: without costs, luck alone gets past the mark about ${Math.round(past * 100)} times in 100. Costs make that rarer.`
}

export const NO_STORAGE =
  "This browser keeps nothing for this page. If you load it again, the count and the lock are lost."
