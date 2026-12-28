import { has, isObject, listOf, once, type Check } from "@/lib/data"
import { FACTORS } from "@/lib/day"
import type { Period } from "@/lib/types"

// lab/board/<period>.json, written by src/lab/board.py. The rows are the fixings of one period.

export type Side = 1 | -1
export type Step = "full" | "half" | "paused" | "stopped"
type LimitName =
  | "gross"
  | "net_dollar"
  | "position"
  | "daily"
  | "monthly"
  | "half"
  | "pause"
  | "stop"

export interface Position {
  currency: string
  side: Side
  /** The row that filled it, and the row that closed it. */
  opened: number
  closed: number
  reason: string
  net: number
  /** One value a day, from `opened` to the day before `closed`. */
  held: number[]
  gain: number[]
  stop: number[]
}

type OrderRow = [
  row: number,
  currency: number,
  kind: "open" | "close" | "halve" | "refused",
  side: Side,
  why: string,
  wanted?: number,
  size?: number,
]

interface PeriodFile {
  dates: string[]
  balance: number[]
  costs: number[]
  moves: number[][]
  votes: string[][]
  positions: Position[]
  orders: OrderRow[]
  events: [row: number, kind: Step | "daily" | "monthly"][]
  open_on: number
}

export type BoardFile = {
  label: string
  currencies: string[]
  limits: Record<LimitName, number>
  target: number
} & Record<Period, PeriodFile>

const isPeriodFile = (v: unknown, currencies: number) => {
  if (!has("dates", "events", "open_on")(v)) return false
  const b = v as PeriodFile
  const days = b.dates.length
  const daily = (list: unknown) => Array.isArray(list) && list.length === days
  return (
    days > 1 &&
    daily(b.balance) &&
    daily(b.costs) &&
    b.moves?.length === currencies &&
    b.moves.every(daily) &&
    b.votes?.length === currencies &&
    b.votes.every(
      (own) =>
        own.length === FACTORS.length &&
        own.every((votes) => votes.length === days - 1)
    ) &&
    listOf(isObject)(b.positions) &&
    b.positions.every((p) =>
      [p.held, p.gain, p.stop].every(
        (list) => list?.length === p.closed - p.opened
      )
    ) &&
    listOf(Array.isArray)(b.orders) &&
    Number.isInteger(b.open_on) &&
    b.open_on >= 0 &&
    b.open_on < days
  )
}

const PERIODS: Period[] = ["development", "final"]

export const isBoard: Check = (v) => {
  if (!has("label", "currencies", "limits", "target")(v)) return false
  const b = v as BoardFile
  return (
    Array.isArray(b.currencies) &&
    PERIODS.some((p) => p in b) &&
    PERIODS.every((p) => !(p in b) || isPeriodFile(b[p], b.currencies.length))
  )
}

/** One file for each period. The view shows one at a time. */
export const loadBoard = (period: Period) =>
  once<BoardFile>(
    `lab/board/${period}.json`,
    (v) => isBoard(v) && period in (v as BoardFile)
  )

export interface Order {
  currency: string
  kind: OrderRow[2]
  side: Side
  why: string
  /** Shares of the balance. An order that closes or halves has none. */
  wanted: number
  size: number
}

export type EventKind =
  "opened" | "closed" | "stop" | "refused" | Step | "daily" | "monthly"

export interface Happening {
  id: string
  row: number
  kind: EventKind
  currency?: string
  side?: Side
  /** Dollars for a closed trade, a share of the balance for an opened one. */
  value?: number
  why?: string
}

/** One period, with the columns that the screen works out once and then only reads. */
export interface Book {
  dates: string[]
  last: number
  openOn: number
  currencies: string[]
  limits: BoardFile["limits"]
  target: number
  balance: number[]
  costs: number[]
  /** The highest balance so far. */
  peak: number[]
  /** The balance at the end of the month before, and of the year before. */
  monthStart: number[]
  yearStart: number[]
  steps: Step[]
  moves: number[][]
  votes: string[][]
  positions: Position[]
  /** For each currency and row, the number of the open position, or -1. */
  open: Int16Array[]
  orders: Map<number, Order[]>
  happenings: Happening[]
}

/** The balance just before each month (7 letters of the date) or year (4) began. */
function startsOf(dates: string[], balance: number[], letters: number) {
  let start = balance[0]
  return balance.map((_, i) => {
    if (i > 0 && dates[i].slice(0, letters) !== dates[i - 1].slice(0, letters))
      start = balance[i - 1]
    return start
  })
}

const RANK: EventKind[] = ["closed", "opened", "stop", "refused"]

function happeningsOf(file: BoardFile, b: PeriodFile): Happening[] {
  const list: Happening[] = b.events.map(([row, kind]) => ({
    id: `${row}-${kind}`,
    row,
    kind,
  }))
  const cut = new Set<string>()
  // The same refused wish on the next days is one event, on its first day.
  const refused = new Map<string, number>()
  for (const [row, j, kind, side, why] of b.orders) {
    const currency = file.currencies[j]
    if (why === "cut") cut.add(`${row + 1}-${currency}`)
    if (kind === "close" && why === "stop")
      list.push({
        id: `${row}-stop-${currency}`,
        row,
        kind: "stop",
        currency,
        side,
      })
    if (kind !== "refused") continue
    const wish = `${currency}${side}${why}`
    if (refused.get(wish) !== row - 1)
      list.push({
        id: `${row}-refused-${currency}`,
        row,
        kind: "refused",
        currency,
        side,
        why,
      })
    refused.set(wish, row)
  }
  for (const {
    currency,
    side,
    opened,
    closed,
    reason,
    net,
    held,
  } of b.positions) {
    list.push({
      id: `${opened}-opened-${currency}`,
      row: opened,
      kind: "opened",
      currency,
      side,
      value: Math.abs(held[0]) / 1e5,
      why: cut.has(`${opened}-${currency}`) ? "cut" : "",
    })
    list.push({
      id: `${closed}-closed-${currency}`,
      row: closed,
      kind: "closed",
      currency,
      side,
      value: net,
      why: reason,
    })
  }
  return list.sort(
    (a, b) => a.row - b.row || RANK.indexOf(a.kind) - RANK.indexOf(b.kind)
  )
}

export function openBook(file: BoardFile, period: Period): Book {
  const b = file[period]
  const days = b.dates.length
  let high = -Infinity
  const open = file.currencies.map(() => new Int16Array(days).fill(-1))
  b.positions.forEach((p, number) =>
    open[file.currencies.indexOf(p.currency)].fill(number, p.opened, p.closed)
  )
  const orders = new Map<number, Order[]>()
  for (const [row, j, kind, side, why, wanted = 0, size = 0] of b.orders) {
    const order = {
      currency: file.currencies[j],
      kind,
      side,
      why,
      wanted: wanted / 1e5,
      size: size / 1e5,
    }
    orders.set(row, [...(orders.get(row) ?? []), order])
  }
  const steps: Step[] = Array(days).fill("full")
  for (const [row, kind] of b.events)
    if (kind !== "daily" && kind !== "monthly") steps.fill(kind, row)
  return {
    dates: b.dates,
    last: days - 1,
    openOn: b.open_on,
    currencies: file.currencies,
    limits: file.limits,
    target: file.target,
    balance: b.balance,
    costs: b.costs,
    peak: b.balance.map((x) => (high = Math.max(high, x))),
    monthStart: startsOf(b.dates, b.balance, 7),
    yearStart: startsOf(b.dates, b.balance, 4),
    steps,
    moves: b.moves,
    votes: b.votes,
    positions: b.positions,
    open,
    orders,
    happenings: happeningsOf(file, b),
  }
}

/** How many of a sorted list come at or before this row. */
export function upTo(rows: { row: number }[], row: number): number {
  let low = 0
  let high = rows.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (rows[middle].row <= row) low = middle + 1
    else high = middle
  }
  return low
}

export const fallOn = (book: Book, row: number) =>
  1 - book.balance[row] / book.peak[row]

/** What one currency shows on one day. */
export interface Line {
  currency: string
  move: number
  /** One vote for each factor. Empty on the last day, which has no decision. */
  votes: number[]
  net: number
  /** What the system wants after the risk check: 1 buy, -1 sell, 0 stay out. */
  action: number
  plan: "" | "open" | "hold" | "halve" | "close" | "refused" | "turn round"
  /** The open position: a signed share of the balance, dollars, and the way to its stop. */
  held: number | null
  gain: number | null
  stop: number | null
}

const VOTES: Record<string, number> = { "+": 1, "-": -1, "0": 0 }

export function lineOn(book: Book, j: number, row: number): Line {
  const currency = book.currencies[j]
  const p = book.positions[book.open[j][row]]
  const day = p ? row - p.opened : 0
  const todo = (book.orders.get(row) ?? []).filter(
    (o) => o.currency === currency
  )
  const opening = todo.find((o) => o.kind === "open")
  const closing = todo.some((o) => o.kind === "close")
  const votes =
    row < book.last ? book.votes[j].map((votes) => VOTES[votes[row]]) : []
  return {
    currency,
    move: book.moves[j][row] / 1e4,
    votes,
    net: votes.reduce((sum, vote) => sum + vote, 0),
    action: opening ? opening.side : p && !closing ? p.side : 0,
    plan: opening
      ? closing
        ? "turn round"
        : "open"
      : closing
        ? "close"
        : todo.some((o) => o.kind === "halve")
          ? "halve"
          : p
            ? "hold"
            : todo.length > 0
              ? "refused"
              : "",
    held: p ? p.held[day] / 1e5 : null,
    gain: p ? p.gain[day] : null,
    stop: p ? p.stop[day] / 1e4 : null,
  }
}

export interface Use {
  id: "gross" | "net_dollar" | "position" | "daily" | "monthly"
  name: string
  used: number
  limit: number
}

/** How much of each limit is used after this day's orders were filled. */
export function usesOn(book: Book, row: number): Use[] {
  let gross = 0
  let net = 0
  let largest = 0
  book.open.forEach((numbers) => {
    const p = book.positions[numbers[row]]
    if (!p) return
    const held = p.held[row - p.opened] / 1e5
    gross += Math.abs(held)
    net += held
    largest = Math.max(largest, Math.abs(held))
  })
  const { balance, monthStart, limits } = book
  const loss = (from: number) => Math.max(0, 1 - balance[row] / from)
  const entry = (id: Use["id"], name: string, used: number): Use => ({
    id,
    name,
    used,
    limit: limits[id],
  })
  return [
    entry("gross", "All positions", gross),
    entry("net_dollar", "Net dollar", Math.abs(net)),
    entry("position", "Largest position", largest),
    entry("daily", "Loss today", loss(balance[Math.max(0, row - 1)])),
    entry("monthly", "Loss this month", loss(monthStart[row])),
  ]
}

export interface MonthSoFar {
  month: string
  value: number
  /** False for the month that this day is in, until its last fixing. */
  finished: boolean
  hit: boolean
}

export interface YearSoFar {
  year: string
  value: number
  months: MonthSoFar[]
  costs: number
  closed: number
  wins: number
}

export function yearOn(book: Book, row: number): YearSoFar {
  const { dates, balance, monthStart, yearStart } = book
  const year = dates[row].slice(0, 4)
  let first = row
  while (first > 0 && dates[first - 1].startsWith(year)) first--
  const months: MonthSoFar[] = []
  let costs = 0
  for (let i = first; i <= row; i++) {
    costs += book.costs[i]
    const month = dates[i].slice(0, 7)
    // The calendar of fixings is known ahead, so this looks at no later price.
    const finished = i === book.last || !dates[i + 1].startsWith(month)
    if (!finished && i < row) continue
    const value = balance[i] / monthStart[i] - 1
    months.push({ month, value, finished, hit: value >= book.target })
  }
  const closed = book.positions.filter(
    (p) => p.closed >= first && p.closed <= row
  )
  return {
    year,
    value: balance[row] / yearStart[row] - 1,
    months,
    costs,
    closed: closed.length,
    wins: closed.filter((p) => p.net > 0).length,
  }
}
