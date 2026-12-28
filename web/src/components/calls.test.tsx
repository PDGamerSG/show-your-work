import { readFileSync } from "node:fs"
import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { direction, drawRounds } from "@/lib/calls"
import { forgetAll, load } from "@/lib/data"
import { date, percent } from "@/lib/format"
import type { CallDay, CallPool } from "@/lib/types"
import { Calls } from "./calls"

function saved(period: string): CallPool {
  return JSON.parse(readFileSync(`public/data/${period}/calls.json`, "utf8"))
}

beforeEach(forgetAll)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it.each(["development", "final"])(
  "draws different dates by kind, never by result, in %s",
  (period) => {
    const pool = saved(period)
    const reverse = (row: CallDay) => ({ ...row, next_20: -row.next_20 })
    const reversed = {
      ...pool,
      opened: pool.opened.map(reverse),
      stayed: pool.stayed.map(reverse),
      refused: pool.refused.map(reverse),
    }
    for (let seed = pool.seed; seed < pool.seed + 100; seed++) {
      const rounds = drawRounds(pool, seed)
      expect(new Set(rounds.map(({ day }) => day.date)).size).toBe(5)
      expect(
        rounds.filter(({ day }) => pool.opened.includes(day))
      ).toHaveLength(2)
      expect(
        rounds.filter(({ day }) => pool.stayed.includes(day))
      ).toHaveLength(2)
      expect(
        rounds.filter(({ day }) => pool.refused.includes(day))
      ).toHaveLength(1)
      expect(drawRounds(reversed, seed)).toEqual(
        rounds.map(({ day, coin }) => ({ day: reverse(day), coin }))
      )
    }
  }
)

it("keeps no bets, skips and unchanged prices out of right and wrong", () => {
  expect(direction("STAY OUT", 0.1)).toBe("No bet")
  expect(direction("STAY OUT", -0.1)).toBe("No bet")
  expect(direction("Show me", 0.1)).toBe("Skipped")
  expect(direction("BUY", 0)).toBe("Level")
  expect(direction("SELL", -0.01)).toBe("Right")
  expect(direction("SELL", 0.01)).toBe("Wrong")
})

it("hides each day until a choice, reveals the refusal and compares both periods together", async () => {
  const pool = saved("final")
  const user = userEvent.setup()
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async (path: string) =>
        new Response(
          JSON.stringify(
            path.includes("development") ? saved("development") : pool
          )
        )
    )
  )
  render(<Calls period="final" />)
  const rounds = drawRounds(pool, pool.seed)
  await screen.findByText("Round 1 of 5")
  for (const [i, { day }] of rounds.entries()) {
    for (const text of day.readings) expect(screen.getByText(text)).toBeTruthy()
    expect(screen.queryByText(/The system chose/)).toBeNull()
    expect(screen.queryByText(/The price (rose|fell|ended)/)).toBeNull()
    expect(document.body.textContent).not.toContain(day.currency)
    expect(document.body.textContent).not.toContain(date(day.date))
    await user.click(
      screen.getByRole("button", {
        name: ["BUY", "STAY OUT", "SELL", "Show me", "BUY"][i],
      })
    )
    const answer = screen.getByText("The system chose " + day.action + ".")
    const movement = screen.getByText(/The price (rose|fell|ended)/)
    expect(movement.textContent).toContain(percent(Math.abs(day.next_20), 2))
    const reveal = screen.getByText(new RegExp(day.currency))
    expect(reveal.textContent).toContain(date(day.date))
    expect(
      answer.compareDocumentPosition(movement) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    expect(
      movement.compareDocumentPosition(reveal) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    if (pool.refused.includes(day))
      expect(screen.getByText(/risk check refused/)).toBeTruthy()
    await user.click(
      screen.getByText(i === 4 ? "Compare the calls" : "Next round")
    )
  }
  expect(await screen.findByText("46.1%")).toBeTruthy()
  expect(screen.getByText("60.5%")).toBeTruthy()
  const table = within(screen.getByRole("table"))
  expect(table.getAllByText("No bet")).toHaveLength(4)
  expect(table.getByText("Skipped")).toBeTruthy()
  expect(table.getByText("Coin")).toBeTruthy()
  expect(screen.getByText(/Five rounds cannot tell/)).toBeTruthy()
  expect(fetch).toHaveBeenCalledTimes(2)
  await user.click(screen.getByText("Five more"))
  const next = drawRounds(pool, pool.seed + 1)[0].day
  const firstDates = rounds.map(({ day }) => day.date)
  for (const { day } of drawRounds(pool, pool.seed + 1))
    expect(firstDates).not.toContain(day.date)
  expect(screen.getByText(next.readings[1])).toBeTruthy()
  expect(screen.queryByRole("table")).toBeNull()
})

it("rejects a missing reading or unknown move before the game starts", async () => {
  const pool = saved("final")
  pool.opened[0].readings.pop()
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify(pool)))
  await expect(load.calls("final")).rejects.toMatchObject({ kind: "broken" })
  pool.opened[0].readings.push("No current reading")
  pool.stayed[0].next_20 = NaN
  await expect(load.calls("final")).rejects.toMatchObject({ kind: "broken" })
})
