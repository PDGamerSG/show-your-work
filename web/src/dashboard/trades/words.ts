import { count, plural, signedMoney } from "@/lib/format"
import { FEW, luckPoints } from "./totals"

const signed = (x: number, digits: number) => {
  const text = Math.abs(x).toFixed(digits)
  if (Number(text) === 0) return text
  return (x < 0 ? "−" : "+") + text
}

/** 1.234 -> "+1.23×", in planned losses */
export const multiple = (x: number) => `${signed(x, 2)}×`

export const gainColour = (x: number) =>
  Math.abs(x) < 0.005 ? undefined : x > 0 ? "text-for" : "text-against"

/** The yen costs less than a cent, so it needs more digits. */
export const quote = (price: number) =>
  `$${price.toFixed(price < 0.05 ? 7 : 5)}`

/** 25000 -> "+$25k" for an axis */
export const shortMoney = (x: number) =>
  Math.abs(x) < 1000
    ? signedMoney(x)
    : `${x < 0 ? "−" : "+"}$${Number((Math.abs(x) / 1000).toFixed(1))}k`

/** `byOutcome` says that a filter uses something nobody knew when the trade opened. */
export function luckSentence(trades: number, byOutcome: boolean): string {
  if (trades === 0) return `No trade matches. Take a filter away.`
  if (trades < FEW)
    return `Too few to mean anything: we need at least ${FEW} trades to read a group. With ${count(trades)}, luck alone can move the win rate by ${luckPoints(trades)} points or more either way.`
  if (byOutcome)
    return "You picked these trades by something that was known only after they closed. So their win rate and total cannot say what works."
  return `With ${count(trades)} trades, luck alone can move the win rate by ${luckPoints(trades)} points or more either way. Trades that run at the same time move together, so the true number is higher. Under ${FEW} trades we call a group too small to read.`
}

export function matchSentence(matching: number, all: number, filters: number) {
  if (!filters) return `All ${plural(all, "trade")}. No filter is on.`
  const left = all - matching
  return `${count(matching)} of ${plural(all, "trade")} ${matching === 1 ? "matches" : "match"}. ${plural(filters, "filter")} ${filters === 1 ? "leaves" : "leave"} out ${count(left)}.`
}
