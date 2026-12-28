import type { Action, DayDecision } from "./types"
import { FACTORS } from "./day"

// Names and units match rules.toml. The saved percentages are rounded for reading.
export const LEVELS = {
  trend: { lookbacks: [21, 63, 252] },
  carry: { min_gap_pct: 0.5 },
  value: { min_gap: 0.05 },
  storm: { ratio: 1.5 },
  crowd: { extreme_pct: 0.9, leaving_weeks: 4 },
  decision: { enter_votes: 2, exit_votes: 0 },
  sizing: { stop_sigmas: 5 },
}

const periods = LEVELS.trend.lookbacks
const majority = Math.floor(periods.length / 2) + 1
const interest = LEVELS.carry.min_gap_pct.toFixed(2)
const cheaper = (-100 * Math.expm1(-LEVELS.value.min_gap)).toFixed(2)
const dearer = (100 * Math.expm1(LEVELS.value.min_gap)).toFixed(2)
const high = LEVELS.crowd.extreme_pct * 100
const low = 100 - high
const crowdRule = `Below ${low}%, the position must rise over ${LEVELS.crowd.leaving_weeks} weeks. Above ${high}%, it must fall.`
const carryIndex = FACTORS.findIndex((factor) => factor.id === "carry")
const stormIndex = FACTORS.findIndex((factor) => factor.id === "storm")

/** Explain the saved vote, even while the reader tries a different one. */
export function voteReason(row: DayDecision, index: number): string {
  const factor = FACTORS[index].id
  const vote = row.votes[index]
  const reading = row.readings[index]
  if (factor === "crowd" && ["SEK", "NOK"].includes(row.currency))
    return "No trader report exists for this currency."
  if (reading === "No current reading") {
    const missing = "Without a current reading this factor cannot vote."
    return factor === "crowd" ? crowdRule + " " + missing : missing
  }

  switch (factor) {
    case "trend":
      return `At least ${majority} periods must agree. We look back ${periods.join(", ")} trading days.`
    case "carry":
      return (
        `The annual interest gap must exceed ${interest}% either way.` +
        (vote ? "" : " This gap did not.")
      )
    case "value": {
      const rule = `Value votes buy past ${cheaper}% below average or sell past ${dearer}% above. These lines are rounded.`
      if (
        reading.startsWith(cheaper + "% below") ||
        reading.startsWith(dearer + "% above")
      )
        return rule + " The vote uses the unrounded gap."
      return rule + (vote ? "" : " Neither line was crossed.")
    }
    case "storm": {
      const rule = `Above ${LEVELS.storm.ratio} times normal, Storm can only cancel Carry.`
      if (!row.votes[carryIndex]) return rule + " Carry had no vote to cancel."
      return (
        rule +
        (vote ? " The two votes cancelled." : " Moves did not cross that line.")
      )
    }
    case "crowd": {
      if (vote) return crowdRule
      const match = reading.match(/ranked at ([\d.]+)%/)
      if (!match) return crowdRule
      const rank = Number(match[1])
      if (rank === high || rank === low) return crowdRule
      if (rank > high) return crowdRule + " It did not fall."
      if (rank < low) return crowdRule + " It did not rise."
      return crowdRule + " The rank was inside those lines."
    }
  }
}

export function newTrade(net: number): Action {
  const threshold = LEVELS.decision.enter_votes
  return net >= threshold ? "BUY" : net <= -threshold ? "SELL" : "STAY OUT"
}

export function choices(votes: number[], index: number) {
  if (index !== stormIndex) return [1, 0, -1]
  return votes[carryIndex] ? [0, -votes[carryIndex]] : [0]
}

export function changeVote(votes: number[], index: number, value: number) {
  const next = [...votes]
  if (choices(votes, index).includes(value)) next[index] = value
  if (!choices(next, stormIndex).includes(next[stormIndex]))
    next[stormIndex] = 0
  return next
}
