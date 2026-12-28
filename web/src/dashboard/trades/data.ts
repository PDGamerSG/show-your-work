import { type Check, has, isObject, listOf, once } from "@/lib/data"
import { CURRENCY_NAMES, FACTORS } from "@/lib/day"
import type { Period } from "@/lib/types"

/** One trade. Money is in dollars. Interest is after the yearly holding charge. */
export interface Trade {
  /** 1 for the first trade that closed. */
  id: number
  currency: string
  side: 1 | -1
  /** The day of the votes. The order is filled at the next daily price. */
  decided: string
  opened: string
  closed: string
  /** Places in the list of dates. */
  openedAt: number
  closedAt: number
  /** Calendar days. */
  days: number
  entry: number
  exit: number
  stop: number
  units: number
  /** The balance that the size was worked out from. */
  balance: number
  /** Shares of that balance. */
  size: number
  share: number
  planned: number
  price: number
  interest: number
  costs: number
  net: number
  /** The net, the best and the worst point, in multiples of the planned loss. */
  multiple: number
  best: number
  worst: number
  won: boolean
  exitReason: string
  /** The day its size was cut in half. */
  halved: string | null
  /** It opened while the whole account traded at half size. */
  halfSize: boolean
  /** 1 buy, -1 sell, 0 no view, in the order of FACTORS. */
  votes: number[]
  reason: string
}

export interface Book {
  label: string
  /** Percent a year on the size of an open position. */
  holdingCharge: number
  dates: string[]
  prices: Record<string, number[]>
  trades: Trade[]
}

const NUMBERS = [
  ...["side", "opened", "closed", "days", "entry", "exit", "stop", "units"],
  ...["balance", "size", "planned", "price", "interest", "costs", "net"],
  ...["share", "multiple", "won", "best", "worst", "reason", "half_size"],
] as const

type Columns = Record<string, number[]> & {
  currency: string[]
  exit_reason: string[]
  halved: (number | null)[]
  votes: number[][]
}

interface SavedPeriod {
  dates: string[]
  prices: Record<string, number[]>
  reasons: string[]
  trades: Columns
}

interface Saved {
  label: string
  factors: string[]
  holding_charge_pct: number
  periods: Record<Period, SavedPeriod>
}

const isPeriod: Check = (v) => {
  if (!has("dates", "prices", "reasons", "trades")(v)) return false
  const { dates, prices, reasons, trades } = v as SavedPeriod
  if (!has("currency", "exit_reason", "halved", "votes", ...NUMBERS)(trades))
    return false
  const n = trades.currency.length
  const inDates = (i: number) => i > 0 && i < dates.length
  return (
    listOf((d) => typeof d === "string")(dates) &&
    Object.values(prices).every((list) => list.length === dates.length) &&
    Object.values(trades).every((list) => list.length === n) &&
    NUMBERS.every((name) => trades[name].every(Number.isFinite)) &&
    trades.currency.every((c) => c in prices && c in CURRENCY_NAMES) &&
    trades.opened.every(inDates) &&
    trades.closed.every((c, i) => inDates(c) && c > trades.opened[i]) &&
    trades.halved.every((h) => h === null || inDates(h)) &&
    trades.votes.every((votes) => votes.length === FACTORS.length) &&
    trades.reason.every((r) => typeof reasons[r] === "string")
  )
}

export const isBlotter: Check = (v) => {
  if (!has("label", "factors", "holding_charge_pct", "periods")(v)) return false
  const { factors, periods } = v as Saved
  return (
    FACTORS.every(({ id }, i) => factors[i] === id) &&
    isObject(periods) &&
    Object.values(periods).length > 0 &&
    Object.values(periods).every(isPeriod)
  )
}

/** Columns make a small file. Rows are easier to work with. */
export function readBook(saved: Saved, period: Period): Book {
  const { dates, prices, reasons, trades: t } = saved.periods[period]
  return {
    label: saved.label,
    holdingCharge: saved.holding_charge_pct,
    dates,
    prices,
    trades: t.currency.map((currency, i) => ({
      id: i + 1,
      currency,
      side: t.side[i] > 0 ? 1 : -1,
      decided: dates[t.opened[i] - 1],
      opened: dates[t.opened[i]],
      closed: dates[t.closed[i]],
      openedAt: t.opened[i],
      closedAt: t.closed[i],
      days: t.days[i],
      entry: t.entry[i],
      exit: t.exit[i],
      stop: t.stop[i],
      units: t.units[i],
      balance: t.balance[i],
      size: t.size[i],
      share: t.share[i],
      planned: t.planned[i],
      price: t.price[i],
      interest: t.interest[i],
      costs: t.costs[i],
      net: t.net[i],
      multiple: t.multiple[i],
      best: t.best[i],
      worst: t.worst[i],
      won: t.won[i] === 1,
      exitReason: t.exit_reason[i],
      halved: t.halved[i] === null ? null : dates[t.halved[i]],
      halfSize: t.half_size[i] === 1,
      votes: t.votes[i],
      reason: reasons[t.reason[i]],
    })),
  }
}

export const loadBook = (period: Period) =>
  once<Saved>(
    `lab/blotter/${period}.json`,
    (v) => isBlotter(v) && period in (v as Saved).periods
  ).then((saved) => readBook(saved, period))
