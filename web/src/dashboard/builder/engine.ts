import { Book, type Trade } from "./book"
import type { FixedRules, Market } from "./pack"
import type { Prepared } from "./prepare"
import { Ladder, type Gate } from "./risk"
import type { Settings } from "./settings"

export const START_BALANCE = 1_000_000

export interface Run {
  /** The rows of the market that were traded. */
  first: number
  stop: number
  /** One number for each day. */
  equity: Float64Array
  costs: Float64Array
  factor: Float64Array
  trades: Trade[]
  /** The day of the overall loss limit. Nothing trades after it. */
  retired: number | null
}

/**
 * Trade one period, a day at a time. Today's votes fill at the next day's price.
 * This is a copy of run() in src/showwork/engine.py. engine.test.ts holds it to the same results.
 */
export function run(
  market: Market,
  data: Prepared,
  rules: FixedRules,
  net: Int8Array,
  s: Settings,
  [first, stop]: [number, number]
): Run {
  const { limits } = rules
  const { dates } = market
  const book = new Book(market, data, {
    enter: s.enter,
    leave: s.leave,
    costMultiple: s.cost,
    cooloff: limits.cooloff_days,
    sizing: {
      plannedLoss: s.loss / 100,
      stressLoss: s.jump / 100,
      cap: s.cap / 100,
      stopSigmas: s.stop,
    },
    stressGap: rules.stress_gap,
    exposure: {
      gross: s.gross / 100,
      net: s.net / 100,
      minRoom: limits.min_room,
    },
  })
  const ladder = new Ladder(START_BALANCE)
  const days = stop - first
  const equity = new Float64Array(days)
  const costs = new Float64Array(days)
  const factor = new Float64Array(days)
  const sameMonth = (a: number, b: number) =>
    dates[a].slice(0, 7) === dates[b].slice(0, 7)
  let before = START_BALANCE
  let monthStart = START_BALANCE
  let monthPaused = false
  let retired: number | null = null

  for (let i = 0; i < days; i++) {
    const t = first + i
    const last = i === days - 1
    const night = book.settle(t, before, last)
    const now = before + night.gain + night.interest - night.costs
    if (!(now > 0 && now < Infinity))
      throw new Error(`The balance was lost on ${dates[t]}.`)
    equity[i] = now
    costs[i] = night.costs

    const wasFull = ladder.factor === 1
    let gate: Gate = ladder.step(t, now, limits)
    if (ladder.retired) retired ??= t
    if (i === 0 || !sameMonth(t, t - 1)) {
      monthStart = before
      monthPaused = false
    }
    if (now <= monthStart * (1 - limits.monthly_loss)) monthPaused = true
    if (gate === "OK" && !last) {
      if (monthPaused && sameMonth(t, t + 1)) gate = "MONTHLY_LOSS"
      else if (now <= before * (1 - limits.daily_loss)) gate = "DAILY_LOSS"
    }
    factor[i] = ladder.factor
    if (!last) {
      book.halve = wasFull && ladder.factor === 0.5
      book.reduced = ladder.factor < 1
      book.decide(t, net, now, ladder.factor, gate)
    }
    before = now
  }
  return { first, stop, equity, costs, factor, trades: book.trades, retired }
}
