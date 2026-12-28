import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import { best, findTeam, teamName, whyNoTrades } from "@/lib/team"
import type { FactorId, Team as TeamData } from "@/lib/types"
import { Team } from "./team"

const ALL: FactorId[] = ["trend", "carry", "value", "storm", "crowd"]
const played = (total_return: number, trades = 9) => ({
  total_return,
  trades,
  largest_fall: -0.05,
})
const team = (
  factors: FactorId[],
  practice: number,
  final: number,
  trades = 9
): TeamData => ({
  factors,
  development: played(practice, trades),
  final: played(final, trades),
})

const TEAMS = [
  team([], 0, 0, 0),
  team(["storm"], 0, 0, 0),
  team(["carry", "value", "storm", "crowd"], 0.2, -0.05),
  team(["trend", "value", "storm", "crowd"], -0.12, 0.14),
  team(ALL, -0.07, 0.12),
]

const show = () => {
  const file = { label: "Looked at after.", votes_needed: 2, teams: TEAMS }
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify(file)))
  return render(<Team />)
}

beforeEach(forgetAll)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("keeps the final test closed until the team is locked in", async () => {
  const user = userEvent.setup()
  show()
  await user.click(await screen.findByRole("button", { name: "Trend" }))
  expect(screen.getByText("+20.0%")).toBeTruthy()
  expect(screen.queryByText("−5.0%")).toBeNull()
  expect(screen.queryByText(/best team in practice/)).toBeNull()

  await user.click(screen.getByRole("button", { name: "Lock my team in" }))
  expect(screen.getAllByText("−5.0%").length).toBeGreaterThan(0)
  expect(
    screen.getByText("You locked in: Carry, Value, Storm and Crowd")
  ).toBeTruthy()
  expect(screen.getByText(/It made 20.0%, and then lost 5.0%/)).toBeTruthy()
  // A locked team cannot be changed.
  await user.click(screen.getByRole("button", { name: "Trend" }))
  expect(screen.getAllByText("+20.0%").length).toBeGreaterThan(0)
})

it("closes the final test again and says the next pick is not blind", async () => {
  const user = userEvent.setup()
  show()
  await user.click(
    await screen.findByRole("button", { name: "Lock my team in" })
  )
  const again = screen.getByRole("button", { name: "Pick another team" })
  await user.click(again)
  expect(document.activeElement).toBe(again)
  expect(screen.queryByText("+12.0%")).toBeNull()
  expect(screen.getByText(/this pick is not blind/)).toBeTruthy()
})

it("finds a team whatever the order it was picked in", () => {
  expect(findTeam(TEAMS, [...ALL].reverse())).toBe(TEAMS[4])
  expect(findTeam(TEAMS, ["trend"])).toBeUndefined()
})

it("does not call a team that never traded the best", () => {
  const losers = [TEAMS[0], team(ALL, -0.07, -0.02)]
  expect(best(losers, "development")).toBe(losers[1])
  expect(best([TEAMS[0]], "final")).toBeUndefined()
})

it("says why a team cannot trade", () => {
  expect(whyNoTrades([], 2)).toMatch(/Nobody/)
  expect(whyNoTrades(["trend"], 2)).not.toMatch(/Storm/)
  expect(whyNoTrades(["storm"], 2)).toMatch(/lead of 2.*against Carry/)
  expect(whyNoTrades(["storm", "carry"], 2)).toMatch(/cancel/)
  expect(whyNoTrades(["trend", "storm"], 2)).toBeNull()
  expect(teamName(["storm", "trend"])).toBe("Trend and Storm")
})
