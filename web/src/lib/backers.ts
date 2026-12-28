import { FACTORS } from "./day"
import { count } from "./format"
import type { Backers } from "./types"

const nameOf = (id: string) => FACTORS.find((f) => f.id === id)?.name ?? id

const mostBacked = (b: Backers) =>
  b.rows.reduce((most, row) => (row.backed > most.backed ? row : most))

/** "Trend backed 380 of the 382 trades" */
export function backersHeading(b: Backers): string {
  if (b.trades === 0) return "Nobody made a trade"
  const most = mostBacked(b)
  return `${nameOf(most.factor)} backed ${count(most.backed)} of the ${count(b.trades)} trades`
}

/** How many trades were that factor plus one other, and what that means. */
export function backersAnswer(b: Backers): string {
  const most = mostBacked(b)
  const least = b.rows.reduce((a, row) => (row.backed < a.backed ? row : a))
  const mostly = most.with_one_other > b.trades / 2
  return [
    `A trade opens when the votes for it lead by ${count(b.enter_votes)} or more.`,
    `In ${count(most.with_one_other)} of the ${count(b.trades)} trades, only ${nameOf(most.factor)} and one other factor voted for it.`,
    mostly &&
      `That is a weakness: the system is mostly ${nameOf(most.factor)} plus one more vote, not five equal voices.`,
    `${nameOf(least.factor)} backed the fewest, ${count(least.backed)}.`,
  ]
    .filter(Boolean)
    .join(" ")
}
