import type { Action, CallDay, CallPool } from "./types"

export type Pick = Action | "Show me"
export interface Round {
  day: CallDay
  coin: "BUY" | "SELL"
}

// Park and Miller's repeatable draw. The same seed gives everyone the same five days.
export function drawRounds(pool: CallPool, seed: number): Round[] {
  function pick(length: number) {
    seed = (seed * 16807) % 2147483647
    return Math.floor((seed / 2147483647) * length)
  }

  const groups = [
    pool.refused,
    pool.opened,
    pool.opened,
    pool.stayed,
    pool.stayed,
  ]
  const rounds: Round[] = []
  for (const group of groups) {
    const choices = group.filter(
      (day) => !rounds.some((round) => round.day.date === day.date)
    )
    if (!choices.length) return []
    // Insert anywhere so the kind of day stays hidden.
    const position = pick(rounds.length + 1)
    const day = choices[pick(choices.length)]
    const coin = pick(2) ? "BUY" : "SELL"
    rounds.splice(position, 0, { day, coin })
  }
  return rounds
}

export function direction(pick: Pick, move: number) {
  if (pick === "Show me") return "Skipped"
  if (pick === "STAY OUT") return "No bet"
  if (!move) return "Level"
  const correct = pick === "BUY" ? move > 0 : move < 0
  return correct ? "Right" : "Wrong"
}
