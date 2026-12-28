import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import type { Period } from "@/lib/types"
import { FrontDoor } from "./front-door"

const READING = ["We can't tell.", "The target is ruled out."]
const summary = (
  period: Period,
  start: string,
  end: string,
  total: number
) => ({
  period,
  start,
  end,
  total_return: total,
  trades: 10,
  cost_check: [],
  claims: [],
  reading: READING,
})
const files: Record<Period, object> = {
  development: summary("development", "2005-01-03", "2016-12-30", -0.073),
  final: summary("final", "2017-01-02", "2026-12-24", 0.124),
}
const serve = (answer: (period: Period) => Promise<Response>) =>
  vi.stubGlobal("fetch", (url: string) =>
    answer(url.includes("final") ? "final" : "development")
  )

beforeEach(forgetAll)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("says what it is, and gives the bad years as plainly as the good ones", async () => {
  serve(async (p) => new Response(JSON.stringify(files[p])))
  render(<FrontDoor periods={["development", "final"]} />)
  expect(screen.getByText(/BUY, SELL or STAY OUT/)).toBeTruthy()
  expect(await screen.findByText("lost 7.3%")).toBeTruthy()
  expect(screen.getByText("Practice, 2005 to 2016")).toBeTruthy()
  expect(screen.getByText("made 12.4%")).toBeTruthy()
  expect(screen.getByText("Final test, 2017 to 2026")).toBeTruthy()
  expect(screen.getByText(READING.join(" "))).toBeTruthy()
})

it("does not use the final test's words before that test has run", async () => {
  serve(async (p) => new Response(JSON.stringify(files[p])))
  render(<FrontDoor periods={["development"]} />)
  expect(await screen.findByText("lost 7.3%")).toBeTruthy()
  expect(screen.getByText("The final test has not been run yet.")).toBeTruthy()
  expect(screen.queryByText(/ruled out/)).toBeNull()
})

it("shows its text while the numbers load, and says so if they never come", async () => {
  let fail = () => {}
  serve(() => new Promise((_, reject) => (fail = () => reject(new Error()))))
  render(<FrontDoor periods={["final"]} />)
  expect(screen.getByText(/nine currencies once a day/)).toBeTruthy()
  expect(screen.getByText("Loading the results")).toBeTruthy()
  fail()
  expect(
    await screen.findByText("The results could not be loaded.")
  ).toBeTruthy()
  expect(screen.getByText("no result")).toBeTruthy()
})
