import { money, percent, plural } from "./format"
import type { Trade, YourCurrency, YourTrade } from "./types"

export type Side = 1 | -1

export interface Plan {
  currency: YourCurrency
  side: Side
  /** The normal daily move. 0.005 is 0.5%. */
  move: number
  /** Each day's price change since the decision, for day 1 onward. */
  path: number[]
  /** The first day the votes no longer agree, or null if they always do. */
  turn: number | null
}

export interface SizeRule {
  id: "stop" | "jump" | "cap"
  /** The largest position this rule allows, as a share of the balance. */
  size: number
}

/** The three size rules in rules.toml. The smallest answer is the size. */
export function sizeRules(
  rules: YourTrade,
  { jump }: YourCurrency,
  move: number
): SizeRule[] {
  return [
    { id: "stop", size: rules.planned_loss / (move * rules.stop_moves) },
    { id: "jump", size: rules.stress_loss / jump },
    { id: "cap", size: rules.position_cap },
  ]
}

export const smallest = (sizes: SizeRule[]) =>
  sizes.reduce((least, rule) => (rule.size < least.size ? rule : least))

export type Ending = "stop" | "votes" | "end"

export interface Outcome {
  size: number
  /** Prices are compared with the price at the decision, which is 1. */
  entry: number
  stop: number
  exit: number
  /** The day the rule said "get out", and the day we did. */
  noticed: number
  closed: number
  ending: Ending
  /** The price was past the stop line on the last day, too late to act on. */
  tooLate: boolean
  planned_loss: number
  costs: number
  net: number
}

/** Follow one trade the way the engine does: see a price today, act at tomorrow's. */
export function follow(rules: YourTrade, plan: Plan): Outcome {
  const { currency, side, move, path, turn } = plan
  const last = path.length
  const price = (day: number) => (day === 0 ? 1 : 1 + path[day - 1])
  const { size } = smallest(sizeRules(rules, currency, move))
  const units = size * rules.balance
  const entry = price(1)
  const distance = move * rules.stop_moves
  const stop = entry * (1 - side * distance)

  const pastStop = (day: number) => side * (price(day) - stop) <= 0

  let noticed = last
  let ending: Ending = "end"
  for (let day = 1; day < last; day++) {
    if (pastStop(day)) ending = "stop"
    else if (turn !== null && day >= turn) ending = "votes"
    else continue
    noticed = day
    break
  }
  const closed = Math.min(noticed + 1, last)
  const exit = price(closed)
  const costs = units * currency.cost * (entry + exit)
  return {
    size,
    entry,
    stop,
    exit,
    noticed,
    closed,
    ending,
    tooLate: ending === "end" && pastStop(last),
    planned_loss: units * entry * distance,
    costs,
    net: side * units * (exit - entry) - costs,
  }
}

export type Shape = "with" | "against" | "jump" | "back"

export const SHAPES: [id: Shape, name: string][] = [
  ["with", "It goes our way"],
  ["against", "It slides against us"],
  ["jump", "It jumps past the stop"],
  ["back", "It dips, then comes back"],
]

/** A made-up price path that shows one thing the rules do. */
export function shapePath(
  shape: Shape,
  rules: YourTrade,
  currency: YourCurrency,
  side: Side,
  move: number
): number[] {
  const stop = move * rules.stop_moves
  const jumpDay = Math.round(rules.days * 0.4)
  return Array.from({ length: rules.days }, (_, i) => {
    const day = i + 1
    const done = i / (rules.days - 1)
    const wiggle = move * 0.6 * Math.sin(i * 2.1)
    if (shape === "with") return side * (stop * 1.2 * done + wiggle)
    if (shape === "against") return side * (-stop * 1.7 * done + wiggle)
    if (shape === "jump")
      return side * (day < jumpDay ? wiggle : -currency.jump)
    return side * (-stop * 1.15 * Math.sin(done * Math.PI * 1.45) + wiggle)
  })
}

/** The furthest a price can be drawn: past the stop, and past the jump. */
export const reachOf = (
  rules: YourTrade,
  currency: YourCurrency,
  move: number
) => Math.max(currency.jump * 1.1, move * rules.stop_moves * 2)

export const within = (reach: number, change: number) =>
  Math.min(reach, Math.max(-reach, change))

/** Draw from one day to another in a straight line, so a fast hand leaves no gaps. */
export function drawLine(
  path: number[],
  from: { day: number; change: number },
  to: { day: number; change: number }
): number[] {
  const next = [...path]
  const steps = Math.abs(to.day - from.day)
  for (let i = 0; i <= steps; i++) {
    const part = steps === 0 ? 1 : i / steps
    const day = from.day + Math.sign(to.day - from.day) * i
    next[day - 1] = from.change + (to.change - from.change) * part
  }
  return next
}

const NAMES: Record<string, string> = {
  EUR: "euros",
  JPY: "yen",
  GBP: "pounds",
  CHF: "Swiss francs",
  AUD: "Australian dollars",
  NZD: "New Zealand dollars",
  CAD: "Canadian dollars",
  SEK: "Swedish kronor",
  NOK: "Norwegian kroner",
}

export function planSentence(rules: YourTrade, plan: Plan, o: Outcome): string {
  const worth = money(o.size * rules.balance)
  const verb = plan.side > 0 ? "Buy" : "Sell"
  return `${verb} ${worth} of ${NAMES[plan.currency.code]}, ${percent(o.size)} of a ${money(rules.balance)} balance. If the price ${plan.side > 0 ? "falls" : "rises"} ${percent(plan.move * rules.stop_moves)}, get out. That should lose about ${money(o.size * rules.balance * plan.move * rules.stop_moves)}.`
}

const WHY: Record<Ending, (o: Outcome) => string> = {
  stop: (o) =>
    `On day ${o.noticed} the price was past the stop line. We got out at the next daily price, on day ${o.closed}.`,
  votes: (o) =>
    `On day ${o.noticed} the votes no longer agreed. We got out at the next daily price, on day ${o.closed}.`,
  end: (o) =>
    o.tooLate
      ? `On day ${o.closed}, the last one, the price was past the stop line. The stop would get us out at the next price.`
      : `Nothing told us to get out, so we held on to day ${o.closed}.`,
}

export const whySentence = (o: Outcome) => WHY[o.ending](o)

export function resultSentence(o: Outcome): string {
  if (Math.round(o.net) === 0) return "You came out level."
  return o.net > 0 ? `You made ${money(o.net)}.` : `You lost ${money(-o.net)}.`
}

/** What this trade shows, in one sentence. */
export function lesson(rules: YourTrade, plan: Plan, o: Outcome): string {
  const end = 1 + plan.path[plan.path.length - 1]
  if (o.ending === "stop") {
    const times = -o.net / o.planned_loss
    const missed = plan.side * (end - o.exit) * o.size * rules.balance
    if (times > 1.2)
      return `That is ${times.toFixed(1)} times the plan. A stop line says when to get out. It does not promise the price. Size is what limits a jump.`
    if (missed > o.planned_loss / 2)
      return "The price then came back without us. That is what a stop costs."
    if (times < 0.8)
      return "The price turned back before we got out. We see one price a day, so the wait can help as well as hurt."
    return "The loss was close to the plan. That is the stop doing its job."
  }
  if (o.ending === "votes")
    return "Most trades end this way. We leave when the reason for the trade is gone, in profit or not."
  if (o.tooLate) return "Until then, no rule had a reason to act."
  if (o.net < 0)
    return "A loss alone is no reason to leave. The votes still agreed, and the price never passed the stop."
  return "No rule takes a profit early. We hold a trade for as long as the votes agree."
}

/** Real trades that lost more than their plan, and the worst of them in plans. */
export function overPlan(trades: Trade[]): { count: number; worst: number } {
  const times = trades.map((t) => -t.return_on_equity / t.planned_loss)
  return {
    count: times.filter((x) => x > 1).length,
    worst: Math.max(0, ...times),
  }
}

const sum = (trades: Trade[]) => trades.reduce((net, t) => net + t.net_pnl, 0)

const ENDINGS: [reason: string, name: string][] = [
  ["votes", "The votes no longer agreed"],
  ["stop", "The price passed the stop line"],
  ["drawdown", "The account paused"],
  ["retired", "The account stopped for good"],
  ["end of test", "The test ended first"],
]

export function endings(
  trades: Trade[]
): { name: string; trades: number; net: number }[] {
  return ENDINGS.map(([reason, name]) => {
    const list = trades.filter((t) => t.exit_reason === reason)
    return { name, trades: list.length, net: sum(list) }
  }).filter((row) => row.trades > 0)
}

/** A profit still open on the last day is less certain than one we took. Say so. */
export function openEndSentence(trades: Trade[]): string {
  const open = trades.filter((t) => t.exit_reason === "end of test")
  if (open.length === 0) return "No trade was still open when the test ended."
  const [all, late] = [sum(trades), sum(open)]
  const share =
    all > 0 && late > 0
      ? ` That is ${percent(late / all, 0)} of all the profit, and no rule had told us to take it yet.`
      : ""
  return `${plural(open.length, "trade")} ${open.length === 1 ? "was" : "were"} still open when the test ended. We closed ${open.length === 1 ? "it" : "them"} at the last price, for ${late < 0 ? "a loss" : "a profit"} of ${money(Math.abs(late))}.${share}`
}
