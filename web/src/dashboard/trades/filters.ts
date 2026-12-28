import { CURRENCY_NAMES, FACTORS } from "@/lib/day"
import type { Trade } from "./data"

export interface Option {
  value: string
  label: string
}

export interface Filter {
  id: string
  name: string
  /** What the empty choice says. */
  any: string
  /** The choices that this list of trades has. */
  options: (trades: Trade[]) => Option[]
  test: (trade: Trade, value: string) => boolean
}

interface Range extends Option {
  from: number
  below: number
}

const LENGTHS: Range[] = [
  { value: "1-2", label: "1 or 2 days", from: 0, below: 3 },
  { value: "3-7", label: "3 to 7 days", from: 3, below: 8 },
  { value: "8-30", label: "8 to 30 days", from: 8, below: 31 },
  { value: "31-90", label: "31 to 90 days", from: 31, below: 91 },
  { value: "91", label: "Over 90 days", from: 91, below: Infinity },
]

/** In multiples of the planned loss. */
const SIZES: Range[] = [
  {
    value: "loss-over-1",
    label: "Lost more than planned",
    from: -Infinity,
    below: -1,
  },
  {
    value: "loss-half-1",
    label: "Lost half to all of the plan",
    from: -1,
    below: -0.5,
  },
  { value: "loss-half", label: "Lost less than half", from: -0.5, below: 0 },
  { value: "gain-half", label: "Made less than half", from: 0, below: 0.5 },
  { value: "gain-half-1", label: "Made half to 1 time", from: 0.5, below: 1 },
  {
    value: "gain-over-1",
    label: "Made 1 time or more",
    from: 1,
    below: Infinity,
  },
]

const within = (ranges: Range[], x: number, value: string) => {
  const range = ranges.find((r) => r.value === value)
  return !!range && x >= range.from && x < range.below
}

const EXITS: Record<string, string> = {
  votes: "Votes changed",
  stop: "Stop",
  "end of test": "Last day",
}
export const exitName = (reason: string) => EXITS[reason] ?? reason

const seen = (trades: Trade[], read: (t: Trade) => string) => [
  ...new Set(trades.map(read)),
]

export const FILTERS: Filter[] = [
  {
    id: "currency",
    name: "Currency",
    any: "All",
    options: (trades) => {
      const here = seen(trades, (t) => t.currency)
      return Object.keys(CURRENCY_NAMES)
        .filter((code) => here.includes(code))
        .map((code) => ({
          value: code,
          label: `${code}, ${CURRENCY_NAMES[code]}`,
        }))
    },
    test: (t, value) => t.currency === value,
  },
  {
    id: "side",
    name: "Side",
    any: "Both",
    options: () => [
      { value: "buy", label: "Buy" },
      { value: "sell", label: "Sell" },
    ],
    test: (t, value) => t.side === (value === "buy" ? 1 : -1),
  },
  {
    id: "year",
    name: "Year closed",
    any: "All",
    options: (trades) =>
      seen(trades, (t) => t.closed.slice(0, 4))
        .sort()
        .map((year) => ({ value: year, label: year })),
    test: (t, value) => t.closed.startsWith(value),
  },
  {
    id: "exit",
    name: "Closed by",
    any: "Any reason",
    options: (trades) => {
      const here = seen(trades, (t) => t.exitReason)
      const known = Object.keys(EXITS).filter((r) => here.includes(r))
      return [...new Set([...known, ...here])].map((reason) => ({
        value: reason,
        label: exitName(reason),
      }))
    },
    test: (t, value) => t.exitReason === value,
  },
  {
    id: "factor",
    name: "Backed by",
    any: "Any factor",
    options: () => FACTORS.map(({ id, name }) => ({ value: id, label: name })),
    test: (t, value) =>
      t.votes[FACTORS.findIndex(({ id }) => id === value)] === t.side,
  },
  {
    id: "result",
    name: "Result",
    any: "Won or lost",
    options: () => [
      { value: "won", label: "Won" },
      { value: "lost", label: "Lost" },
    ],
    test: (t, value) => t.won === (value === "won"),
  },
  {
    id: "size",
    name: "Against planned loss",
    any: "Any size",
    options: () => SIZES,
    test: (t, value) => within(SIZES, t.multiple, value),
  },
  {
    id: "length",
    name: "Length",
    any: "Any length",
    options: () => LENGTHS,
    test: (t, value) => within(LENGTHS, t.days, value),
  },
]

export type Picks = Record<string, string>

/** The filters in the address. A value that does not exist is left out. */
export function readPicks(params: URLSearchParams, trades: Trade[]): Picks {
  const picks: Picks = {}
  for (const filter of FILTERS) {
    const value = params.get(filter.id)
    if (value && filter.options(trades).some((o) => o.value === value))
      picks[filter.id] = value
  }
  return picks
}

export function applyPicks(trades: Trade[], picks: Picks): Trade[] {
  const on = FILTERS.filter((f) => picks[f.id])
  return trades.filter((t) => on.every((f) => f.test(t, picks[f.id])))
}

/** These use something that is known only once the trade has closed. */
const OUTCOMES = ["exit", "result", "size", "length"]
export const byOutcome = (picks: Picks) => OUTCOMES.some((id) => picks[id])

/** Clears every filter, with wrong values too. */
export const NO_FILTERS: Record<string, null> = Object.fromEntries(
  FILTERS.map(({ id }) => [id, null])
)
