import type { Period } from "@/lib/types"
import {
  ORDER,
  type LimitName,
  type PeriodFile,
  type RealMove,
  type ShockFile,
} from "./data"

/** The account after one fixing. Every list has one entry for each currency. */
export interface Day {
  date: string
  balance: number
  /** The highest balance so far. */
  peak: number
  /** The balance that the month's loss counts from. */
  monthStart: number
  halfSize: boolean
  /** Signed share of the balance. */
  weight: number[]
  /** The price move that reaches the stop. */
  stop: number[]
  order: number[]
  /** Ordered for the next fixing, signed share of the balance. */
  opening: number[]
  /** From a new position's entry to its stop. */
  distance: number[]
  newMonth: [boolean, boolean, boolean]
}

const DAY = 86_400_000
export function nextWeekday(date: string): string {
  const day = new Date(`${date}T00:00:00Z`)
  const ahead = { 5: 3, 6: 2 }[day.getUTCDay()] ?? 1
  return new Date(day.getTime() + ahead * DAY).toISOString().slice(0, 10)
}
const monthOf = (date: string) => date.slice(0, 7)

/** Every day of a period, unpacked once from the compact file. */
export function unpack(file: ShockFile, period: Period): Day[] {
  const { dates, balance, count, held, opening }: PeriodFile =
    file.periods[period]
  const blank = () => new Array<number>(file.currencies.length).fill(0)
  const all = [...dates]
  all.push(nextWeekday(all[all.length - 1]))
  all.push(nextWeekday(all[all.length - 1]))
  all.push(nextWeekday(all[all.length - 1]))
  let at = 0
  let peak = file.start_balance
  let monthStart = file.start_balance
  const days = dates.map((date, i): Day => {
    peak = Math.max(peak, balance[i])
    if (i && monthOf(date) !== monthOf(dates[i - 1]))
      monthStart = balance[i - 1]
    const day: Day = {
      date,
      balance: balance[i],
      peak,
      monthStart,
      halfSize: balance[i] <= peak * (1 - file.limits.halve),
      weight: blank(),
      stop: blank(),
      order: blank(),
      opening: blank(),
      distance: blank(),
      newMonth: [
        monthOf(all[i]) !== monthOf(all[i + 1]),
        monthOf(all[i + 1]) !== monthOf(all[i + 2]),
        monthOf(all[i + 2]) !== monthOf(all[i + 3]),
      ],
    }
    for (const end = at + count[i]; at < end; at++) {
      const j = held.currency[at]
      day.weight[j] = held.weight[at]
      day.stop[j] = held.stop[at]
      day.order[j] = held.order[at]
    }
    return day
  })
  opening.day.forEach((i, k) => {
    days[i].opening[opening.currency[k]] = opening.weight[k]
    days[i].distance[opening.currency[k]] = opening.distance[k]
  })
  return days
}

/** What the account looks like at a fixing after the prices moved. */
export interface Step {
  balance: number
  /** The gain or loss of this fixing, in all and by currency. */
  total: number
  change: number[]
  /** Open positions whose price is at or past the stop. */
  past: boolean[]
  /** What the rules order now. It fills at the next fixing. */
  order: number[]
  /** What is still open at this fixing, in dollars. */
  value: number[]
  reached: Record<LimitName, boolean>
  /** A fall of 12% or 20% came, here or at the fixing before. Everything is closed. */
  ended: boolean
  /** How far down: today, this month, and from the highest balance. Zero or less. */
  down: { day: number; month: number; peak: number }
  /** The month ends here, so its limit blocks nothing. */
  monthOver: boolean
}

type Moves = number[] | ((value: number[]) => number[])

/**
 * Two price moves in a row. The orders of one fixing fill at the next one, after its move, so
 * nothing can avoid the first move, and the second still hits what is about to be closed.
 * Votes stay as they were. Interest and costs are left out.
 */
export function after(
  day: Day,
  first: Moves,
  second: Moves,
  limits: ShockFile["limits"]
): [Step, Step] {
  let { balance, monthStart, peak } = day
  let monthClosed = false
  let half = day.halfSize
  let ended = false
  let value = day.weight.map((w) => w * balance)
  let stop = day.stop
  let order = day.order
  const small = order.map((o) => o === ORDER.halve || o === ORDER.keepHalf)

  const run = (given: Moves, step: 0 | 1): Step => {
    const move = typeof given === "function" ? given(value) : given
    const change = value.map((v, j) => v * move[j])
    const before = balance
    const total = change.reduce((sum, c) => sum + c, 0)
    balance += total

    value = value.map((v, j) => {
      if (order[j] === ORDER.close) return 0
      return (v + change[j]) * (order[j] === ORDER.halve ? 0.5 : 1)
    })
    stop = stop.map((s, j) => (1 + s) / (1 + move[j]) - 1)
    if (step === 0)
      day.opening.forEach((w, j) => {
        if (!w) return
        value[j] = w * day.balance * (1 + move[j])
        stop[j] = -Math.sign(w) * day.distance[j]
        small[j] = day.halfSize
      })

    if (day.newMonth[step]) {
      monthStart = before
      monthClosed = false
    }
    monthClosed ||= balance <= monthStart * (1 - limits.monthly)
    peak = Math.max(peak, balance)
    const below = (limit: number) => balance <= peak * (1 - limit)
    ended ||= below(limits.flat) || below(limits.retire)
    const cut = !half && below(limits.halve)
    half = below(limits.halve)

    const past = value.map((v, j) => v !== 0 && Math.sign(v) * stop[j] >= 0)
    order = value.map((v, j) => {
      if (!v) return ORDER.keep
      if (ended || past[j]) return ORDER.close
      if (!cut || small[j]) return ORDER.keep
      small[j] = true
      return ORDER.halve
    })
    return {
      balance,
      total,
      change,
      past,
      order,
      value,
      reached: {
        daily: balance <= before * (1 - limits.daily),
        monthly: monthClosed,
        halve: below(limits.halve),
        flat: below(limits.flat),
        retire: below(limits.retire),
      },
      ended,
      down: {
        day: Math.min(0, balance / before - 1),
        month: Math.min(0, balance / monthStart - 1),
        peak: balance / peak - 1,
      },
      monthOver: day.newMonth[step + 1],
    }
  }
  return [run(first, 0), run(second, 1)]
}

/** The rules' own jump for every position, each against us. */
export const againstUs = (gaps: number[]) => (value: number[]) =>
  value.map((v, j) => (v ? -Math.sign(v) * gaps[j] : 0))

export const net = (day: Day) => day.weight.reduce((sum, w) => sum + w, 0)
export const gross = (day: Day) =>
  day.weight.reduce((sum, w) => sum + Math.abs(w), 0)

/** The dollar's own move: the plain average of all nine currencies, turned round. */
export const dollarMove = (moves: number[]) =>
  -moves.reduce((sum, m) => sum + m, 0) / moves.length

/** On how many days since 1999 a price moved this much or more, up or down. */
export function daysThisLarge(
  history: ShockFile["history"],
  currency: string,
  move: number
): number {
  const sizes = history.sizes[currency]
  const least = Math.round(Math.abs(move) * 1e5)
  let low = 0
  let high = sizes.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (sizes[middle] < least) low = middle + 1
    else high = middle
  }
  return sizes.length - low
}

export type Needed =
  | { kind: "reached" }
  /** Buys and sells cancel out, so the dollar changes nothing. */
  | { kind: "cancels" }
  /** Prices would have to fall to zero or lower. */
  | { kind: "below-zero" }
  /** Up is a dollar that gains: every currency loses this share of its price. */
  | { kind: "move"; dollar: number }

/** The exact move of the dollar, at one fixing, that brings the balance down to a limit. */
export function dollarNeeded(day: Day, limit: number): Needed {
  const loss = 1 - (day.peak * (1 - limit)) / day.balance
  if (loss <= 0) return { kind: "reached" }
  const bet = net(day)
  if (Math.abs(bet) < 1e-6) return { kind: "cancels" }
  const dollar = loss / bet
  return dollar >= 1 ? { kind: "below-zero" } : { kind: "move", dollar }
}

/** What the same moves would do to each day's positions, as a share of that day's balance. */
export function everyDay(
  days: Day[],
  movesOn: (day: Day) => number[]
): number[] {
  return days.map((day) => {
    if (!day.weight.some(Boolean)) return 0
    const moves = movesOn(day)
    return day.weight.reduce((sum, w, j) => sum + w * moves[j], 0)
  })
}

export function smallestAt(values: number[], from = 0, to = values.length) {
  let best = from
  for (let i = from + 1; i < to; i++) if (values[i] < values[best]) best = i
  return best
}

export interface Stretch {
  /** The day with the lowest result in these days. A press on the chart goes there. */
  day: number
  low: number
  high: number
}

/** A chart is far narrower than 3,000 days, so each point stands for a few days in a row. */
export function stretches(values: number[], points: number): Stretch[] {
  const size = Math.max(1, Math.ceil(values.length / points))
  const found: Stretch[] = []
  for (let from = 0; from < values.length; from += size) {
    const to = Math.min(values.length, from + size)
    const day = smallestAt(values, from, to)
    let high = 0
    for (let i = from; i < to; i++) high = Math.max(high, values[i])
    found.push({ day, low: Math.min(0, values[day]), high })
  }
  return found
}

export const findMove = (shocks: RealMove[], id: string | null) =>
  shocks.find((shock) => shock.id === id)
