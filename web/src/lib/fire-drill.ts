import { date, percent, plural, signedPercent } from "./format"
import type { DrillSize, FireDrill, Fired, LossLimit } from "./types"

/** What sets each limit off, what it then does, and what we call it in a sentence. */
export const LIMITS: Record<
  LossLimit,
  { falls: string; then: string; name: string }
> = {
  daily: {
    falls: "in a day",
    then: "No new trades at the next fixing",
    name: "the daily limit",
  },
  monthly: {
    falls: "in a month",
    then: "No new trades until the next month",
    name: "the monthly limit",
  },
  half: {
    falls: "from the peak",
    then: "Halve every position",
    name: "the cut to half size",
  },
  pause: {
    falls: "from the peak",
    then: "Close everything and wait",
    name: "the pause",
  },
  stop: {
    falls: "from the highest balance",
    then: "Close everything and stop for good",
    name: "the stop for good",
  },
}

export const betName = (times: number) =>
  times === 1 ? "our own bets" : `bets ${times} times ours`

export function drillTitle(d: FireDrill): string {
  return d.sizes.some((size) => size.fired.every((f) => f.dates.length > 0))
    ? "We raised the bets until every loss limit fired"
    : "We raised the bets to test the loss limits"
}

const listed = (names: string[]) =>
  names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`

/** Why the drill was needed: the limits that our own bets never set off. */
export function untested(d: FireDrill): string {
  const quiet = d.sizes
    .find((size) => size.times === 1)
    ?.fired.filter((f) => f.dates.length === 0)
    .map((f) => LIMITS[f.limit].name)
  return quiet?.length
    ? `With our own bets, ${listed(quiet)} never fired in these years. So those years could not show that they work.`
    : "With our own bets, every loss limit fired in these years."
}

/** Open on the smallest bets that set off the pause, so there is something to see. */
export function firstPause(d: FireDrill): DrillSize {
  return (
    d.sizes.find((size) =>
      size.fired.some((f) => f.limit === "pause" && f.dates.length > 0)
    ) ?? d.sizes[0]
  )
}

const fall = (x: number) => percent(Math.abs(x))

/** The fall first, then what the safety did to the return, then the end of trading. */
export function drillSentences(size: DrillSize): string[] {
  const { with: on, without: off } = size
  const same =
    fall(on.largest_fall) === fall(off.largest_fall) &&
    signedPercent(on.total_return) === signedPercent(off.total_return)
  if (same)
    return [
      `With ${betName(size.times)}, the largest fall was ${fall(on.largest_fall)}, with or without the limits.`,
      "They made no difference.",
    ]
  const price =
    on.total_return < off.total_return
      ? "That safety had a price. The total return was"
      : "The limits also lost less money. The total return was"
  const stopped = size.fired.find((f) => f.limit === "stop")?.dates[0]
  return [
    `With ${betName(size.times)}, the largest fall was ${fall(on.largest_fall)} with the limits and ${fall(off.largest_fall)} without them.`,
    `${price} ${signedPercent(on.total_return)} instead of ${signedPercent(off.total_return)}.`,
    ...(stopped
      ? [`The limits stopped trading for good on ${date(stopped)}.`]
      : []),
  ]
}

/** The days a limit fired, one to a line. More than three are counted instead. */
export function firedLines({ dates, reached }: Fired): string[] {
  if (dates.length === 0) return ["Never"]
  if (dates.length > 3)
    return [
      plural(dates.length, "time"),
      `${date(dates[0])} to ${date(dates.at(-1))}`,
    ]
  return dates.map((day, i) =>
    reached[i] === undefined
      ? date(day)
      : `${date(day)}, closed ${percent(reached[i])} down`
  )
}

/** The worst fall over all the bet sizes, and the furthest that any fall went past its line. */
export function overall(d: FireDrill) {
  const past = d.sizes.flatMap((size) =>
    size.fired.flatMap((f) => f.reached.map((reached) => reached - f.line))
  )
  return {
    with: fall(Math.min(...d.sizes.map((size) => size.with.largest_fall))),
    without: fall(
      Math.min(...d.sizes.map((size) => size.without.largest_fall))
    ),
    past: past.length ? (Math.max(...past) * 100).toFixed(1) : null,
  }
}
