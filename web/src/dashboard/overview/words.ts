import { CURRENCY_NAMES } from "@/lib/day"
import { percent, signedMoney } from "@/lib/format"
import type {
  Book,
  EventKind,
  Happening,
  Order,
  Side,
  Step,
  Use,
} from "./board"

export const sideWord = (side: number) =>
  side > 0 ? "Buy" : side < 0 ? "Sell" : "Stay out"

export const signedVote = (net: number) =>
  net > 0 ? `+${net}` : net < 0 ? `−${-net}` : "0"

export const STEP_WORDS: Record<Step, string> = {
  full: "Full size",
  half: "Half size",
  paused: "Paused",
  stopped: "Stopped",
}

/** What the size step means, and how far it is to the next one. */
export function stepSentence(book: Book, step: Step, fall: number): string {
  const { half, pause } = book.limits
  const now = `The fall is ${percent(fall)}.`
  if (step === "full") return `${now} Half size starts at ${percent(half, 0)}.`
  if (step === "half")
    return `${now} Full size returns below ${percent(half, 0)}. A pause starts at ${percent(pause, 0)}.`
  if (step === "paused") return `${now} Everything is closed for 20 fixings.`
  return `${now} The system has stopped for good.`
}

/** Why a limit can read more than 100% and still not be broken. */
export function limitNote(uses: Use[]): string {
  const over = uses.filter((u) => u.used >= u.limit)
  const loss = over.find((u) => u.id === "daily" || u.id === "monthly")
  if (loss)
    return loss.id === "daily"
      ? "The loss today reached its limit. No new position may open at the next fixing."
      : "The loss this month reached its limit. No new position may open until next month."
  if (over.length > 0)
    return `${over.map((u) => u.name).join(" and ")}: over the line. The line holds for new orders. A price move or a closed position can carry the book past it.`
  return "The position limits hold for new orders. A price move or a closed position can carry the book past a line."
}

export const REFUSED: Record<string, string> = {
  NO_ROOM: "too little room beside the other positions",
  COOLING_OFF: "still waiting after a stop",
  DAILY_LOSS: "the loss of the day reached its limit",
  MONTHLY_LOSS: "the loss of the month reached its limit",
  DRAWDOWN_PAUSE: "trading is paused after a large fall",
  RETIRED: "the system has stopped for good",
  MISSING_PRICE: "there was no price",
}

export const CLOSED: Record<string, string> = {
  votes: "its votes changed",
  stop: "its stop",
  drawdown: "the pause after a large fall",
  retired: "the overall loss limit",
  "end of test": "the test ended",
}

export function orderWords(order: Order): { what: string; why: string } {
  const { kind, side, why, wanted, size } = order
  const word = sideWord(side).toLowerCase()
  if (kind === "open")
    return {
      what: `Open a ${word} of ${percent(size)}`,
      why:
        why === "cut"
          ? `Cut from ${percent(wanted)}: the limits on all positions left less room.`
          : "It passed every check.",
    }
  if (kind === "refused")
    return {
      what: `Refused: a ${word} of ${percent(wanted)}`,
      why: `The reason: ${REFUSED[why] ?? why}.`,
    }
  if (kind === "halve")
    return {
      what: `Halve the ${word}`,
      why: `The balance fell to the half-size line.`,
    }
  return {
    what: `Close the ${word}`,
    why:
      why === "stop"
        ? "The price reached its stop."
        : why === "votes"
          ? "The votes no longer lean its way."
          : `The reason: ${CLOSED[why] ?? why}.`,
  }
}

const ACCOUNT: Partial<Record<EventKind, string>> = {
  half: "Half size starts: the balance fell to the first line",
  full: "Full size again",
  paused: "Trading pauses and every position closes",
  stopped: "Trading stops for good",
  daily: "Daily loss limit reached: no new positions at the next fixing",
  monthly: "Monthly loss limit reached: no new positions this month",
}

/** One line of the log, without its day. */
export function happeningWords(h: Happening): string {
  const side = sideWord(h.side as Side).toLowerCase()
  if (h.kind === "opened")
    return `Opened a ${side}, ${percent(h.value)}${h.why === "cut" ? ", cut to fit" : ""}`
  if (h.kind === "closed")
    return `Closed the ${side}, ${CLOSED[h.why ?? ""] ?? h.why}`
  if (h.kind === "stop") return `The price reached the stop of the ${side}`
  if (h.kind === "refused")
    return `Refused a ${side}: ${REFUSED[h.why ?? ""] ?? h.why}`
  return ACCOUNT[h.kind] ?? h.kind
}

export const happeningLabel = (h: Happening) =>
  [
    h.currency && CURRENCY_NAMES[h.currency],
    happeningWords(h),
    h.kind === "closed" && signedMoney(h.value),
  ]
    .filter(Boolean)
    .join(". ")

export type Filter = "all" | "trades" | "stops" | "refused" | "limits"

export const FILTERS: Record<Filter, { name: string; kinds: EventKind[] }> = {
  all: { name: "All events", kinds: [] },
  trades: { name: "Opened and closed", kinds: ["opened", "closed"] },
  stops: { name: "Stops reached", kinds: ["stop"] },
  refused: { name: "Refused or cut", kinds: ["refused"] },
  limits: {
    name: "Account limits",
    kinds: ["half", "full", "paused", "stopped", "daily", "monthly"],
  },
}

export const readFilter = (text: string | null): Filter =>
  text !== null && Object.hasOwn(FILTERS, text) ? (text as Filter) : "all"

export function filtered(list: Happening[], filter: Filter): Happening[] {
  if (filter === "all") return list
  const { kinds } = FILTERS[filter]
  return list.filter(
    (h) => kinds.includes(h.kind) || (filter === "refused" && h.why === "cut")
  )
}
