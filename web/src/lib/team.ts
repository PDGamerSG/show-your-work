import { FACTORS } from "./day"
import type { FactorId, Period, Team } from "./types"

/** ["trend", "storm"] -> "Trend and Storm" */
export function teamName(factors: FactorId[]): string {
  const names = FACTORS.filter((f) => factors.includes(f.id)).map((f) => f.name)
  if (names.length < 2) return names[0] ?? "Nobody"
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
}

/** The team with exactly these members, in any order. */
export function findTeam(teams: Team[], picked: FactorId[]): Team | undefined {
  return teams.find(
    (team) =>
      team.factors.length === picked.length &&
      team.factors.every((id) => picked.includes(id))
  )
}

/** The team that made the most in one period, among those that traded in it. */
export function best(teams: Team[], period: Period): Team | undefined {
  return teams
    .filter((team) => team[period].trades > 0)
    .reduce<Team | undefined>(
      (top, team) =>
        top && top[period].total_return >= team[period].total_return
          ? top
          : team,
      undefined
    )
}

/** Why a team can never trade, or null if it can. */
export function whyNoTrades(
  factors: FactorId[],
  votesNeeded: number
): string | null {
  if (factors.length === 0) return "Nobody is on the team, so nobody votes."
  if (factors.length < votesNeeded) {
    const rule = `Each factor has one vote, and a trade takes a lead of ${votesNeeded}. This team never trades.`
    return factors[0] === "storm"
      ? `${rule} Storm was built as Carry's off switch: on stormy days it votes against Carry, and on other days it has no view.`
      : rule
  }
  if (teamName(factors) === "Carry and Storm")
    return "Storm always votes against Carry, so the two cancel. They never agree, and this team never trades."
  return null
}
