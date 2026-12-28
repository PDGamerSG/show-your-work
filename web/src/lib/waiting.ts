import { count, date, percent, plural } from "./format"
import type { Start, Waiting } from "./types"

const DAYS_A_YEAR = 365.25

/** 16 -> "16 days", 154 -> "5 months", 2269 -> "6.2 years" */
export function waitText(days: number): string {
  if (days < 60) return plural(days, "day")
  if (days < 2 * DAYS_A_YEAR)
    return plural(Math.round((days / DAYS_A_YEAR) * 12), "month")
  return `${(days / DAYS_A_YEAR).toFixed(1)} years`
}

export function waitingTitle(w: Waiting): string {
  if (w.start_days === 0) return "How long would you have waited?"
  return w.middle_days === null
    ? `From ${count(w.never)} of ${count(w.start_days)} start days, you were not ahead at the end`
    : `The middle wait to be ahead for good was ${waitText(w.middle_days)}`
}

/** How the start stands beside the end of the test. */
function atTheEnd(start: Start, end: number): string {
  const size = percent(Math.abs(end / start.balance - 1))
  return size === "0.0%"
    ? "level with your start"
    : `${size} ${end < start.balance ? "below" : "above"} your start`
}

/** One start, told in two sentences. */
export function startSentences(w: Waiting, start: Start): [string, string] {
  const from = `From ${date(start.date)}, you would`
  const fall = percent(Math.abs(start.deepest))
  const lowest =
    fall === "0.0%"
      ? "The balance never fell clearly below your start."
      : `The deepest fall on the way was ${fall} below your start, on ${date(start.deepest_date)}.`
  return start.days === null
    ? [
        `${from} never have been ahead for good. When the test ended on ${date(w.end)}, the balance was ${atTheEnd(start, w.end_balance)}.`,
        lowest,
      ]
    : [
        `${from} have been ahead for good after ${waitText(start.days)}, on ${date(start.ahead)}.`,
        lowest,
      ]
}

/** The longest time under an earlier high. */
export function longestSentence({ longest_below_high: l }: Waiting): string {
  if (!l) return "The balance was never below an earlier high."
  return l.recovered
    ? `The longest wait to get back to a high was ${waitText(l.days)}, from ${date(l.from)} to ${date(l.to)}.`
    : `The high of ${date(l.from)} was never reached again. The test ended ${waitText(l.days)} later.`
}

/** The first start of each year, for the table. */
export const yearly = (starts: Start[]) =>
  starts.filter(
    (start, i) =>
      i === 0 || start.date.slice(0, 4) !== starts[i - 1].date.slice(0, 4)
  )
