import type { Action, DayDecision, Story } from "./types"

/** The number of trading days in the saved next_20 move. */
export const AHEAD = 20

export const FACTORS = [
  { id: "trend", name: "Trend", question: "Has it been rising?" },
  {
    id: "carry",
    name: "Carry",
    question: "Does it pay more interest than the dollar?",
  },
  { id: "value", name: "Value", question: "Is it cheap after inflation?" },
  { id: "storm", name: "Storm", question: "Is the market panicking?" },
  { id: "crowd", name: "Crowd", question: "Is a crowded bet breaking up?" },
] as const

export const CURRENCY_NAMES: Record<string, string> = {
  EUR: "Euro",
  JPY: "Japanese yen",
  GBP: "British pound",
  CHF: "Swiss franc",
  AUD: "Australian dollar",
  NZD: "New Zealand dollar",
  CAD: "Canadian dollar",
  SEK: "Swedish krona",
  NOK: "Norwegian krone",
}

export const ACTIONS: Action[] = ["BUY", "SELL", "STAY OUT"]

/** The fixing on or just before `day`. Before the first fixing, the first one. */
export function nearestFixing(dates: string[], day: string): string | null {
  if (dates.length === 0) return null
  let low = 0
  let high = dates.length - 1
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    if (dates[mid] <= day) low = mid
    else high = mid - 1
  }
  return dates[low]
}

/** Splits "STAY OUT of the yen. Two say buy..." into the answer and its reason. */
export function splitSentence(sentence: string): {
  answer: string
  reason: string
} {
  const cut = sentence.search(/[.!?]\s/)
  if (cut === -1) return { answer: sentence, reason: "" }
  return {
    answer: sentence.slice(0, cut + 1),
    reason: sentence.slice(cut + 1).trim(),
  }
}

/** The story whose trade was being decided or held on that day. */
export function storyOn(
  stories: Story[],
  day: string,
  currency: string
): Story | undefined {
  return stories.find(
    (s) => s.currency === currency && s.decided <= day && day < s.closed
  )
}

export function voteWord(vote: number): "Buy" | "Sell" | "No view" {
  return vote > 0 ? "Buy" : vote < 0 ? "Sell" : "No view"
}

const GATES: Record<string, string> = {
  OK: "Nothing was blocked.",
  MISSING_PRICE: "Refused: there was no price that day.",
  RETIRED: "Refused: the system had already stopped for good after a 20% fall.",
  DRAWDOWN_PAUSE: "Refused: trading was paused after a 12% fall.",
  MONTHLY_LOSS:
    "Refused: down 4% that month, so no new positions until the next one.",
  DAILY_LOSS:
    "Refused: down 1.5% in a day, so no new positions at the next fixing.",
  COOLING_OFF: "The system was still waiting after a stop.",
  NO_ROOM: "Other positions left too little room.",
  CUT_TO_FIT: "Cut down: the full size did not fit beside the other positions.",
  STOP_LOSS: "Closing: the price reached the stop.",
}

/** The whole account has a limit too. On its first day it closes what is open. */
const CLOSING: Record<string, string> = {
  RETIRED: "Closing: the whole balance had fallen 20%, so the system stops.",
  DRAWDOWN_PAUSE:
    "Closing: the whole balance had fallen 12%, so trading pauses.",
}

export function gateText(gate: string, order = "none"): string {
  if (order === "close" && CLOSING[gate]) return CLOSING[gate]
  return GATES[gate] ?? `Risk rule: ${gate}.`
}

const ORDERS: Record<string, string> = {
  open: "The plan was to open at the next daily price",
  close: "The plan was to close at the next daily price",
  hold: "The system kept its position",
  resize: "The plan was to halve the position at the next daily price",
  none: "No order",
}

export function orderText(order: string): string {
  return ORDERS[order] ?? order
}

/** What set the size. A size that was cut was not set by the usual limit. */
export function sizeText(decision: DayDecision): string {
  if (decision.gate === "CUT_TO_FIT")
    return "of the balance, set by the room the other positions left"
  return decision.size_limit
    ? `of the balance, set by the ${decision.size_limit}`
    : "of the balance"
}

/** A move too small to call a rise or a fall. */
export const isFlat = (move: number) => Math.abs(move) < 0.0005

/** What the price did, and whether that suited the decision. Never calls a decision good or bad. */
export function outcome(decision: DayDecision): {
  headline: string
  note: string
} {
  const name = CURRENCY_NAMES[decision.currency] ?? decision.currency
  const move = decision.next_20
  if (move === null || !Number.isFinite(move)) {
    return {
      headline: "Not known.",
      note: "This day is too close to the end of the data.",
    }
  }
  const flat = isFlat(move)
  const headline = flat
    ? `The ${name} hardly moved.`
    : `The ${name} ${move > 0 ? "rose" : "fell"}.`
  let note =
    decision.order === "close"
      ? "The system was closing its position, so only the first day of that could touch it."
      : "The system had no position to gain or lose from it."
  if (decision.action !== "STAY OUT") {
    const suited = (decision.action === "BUY") === move > 0
    note = flat
      ? "That made little difference to this decision."
      : suited
        ? "That move suited the decision."
        : "That move went against the decision."
  }
  return {
    headline,
    note: `${note} One result cannot show whether a decision was sensible.`,
  }
}

export function dayTotals(rows: DayDecision[]) {
  let planned = 0
  let jump = 0
  for (const row of rows) {
    if (!row.weight) continue
    if (row.planned_loss === null || row.stress_loss === null) {
      return { planned: null, jump: null }
    }
    planned += row.planned_loss
    jump += row.stress_loss
  }
  return { planned, jump }
}

export function changedAnswers(rows: DayDecision[], before: DayDecision[]) {
  return rows
    .filter((row) =>
      before.some(
        (old) => old.currency === row.currency && old.action !== row.action
      )
    )
    .map((row) => row.currency)
}
