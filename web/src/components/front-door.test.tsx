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
  mean_daily_low: -0.001,
  mean_daily_high: 0.002,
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
  render(<FrontDoor periods={["development", "final"]} onTour={vi.fn()} />)
  expect(screen.getByText(/BUY, SELL or STAY OUT/)).toBeTruthy()
  expect(await screen.findByText("lost 7.3%")).toBeTruthy()
  expect(screen.getByText("Practice").textContent).toBe("Practice 2005 to 2016")
  expect(screen.getByText("made 12.4%")).toBeTruthy()
  expect(screen.getByText("Final test").textContent).toBe(
    "Final test 2017 to 2026"
  )
  expect(screen.getByRole("status").textContent).toBe(
    "It made 12.4%. Luck could explain it."
  )
  expect(screen.getByText(READING.join(" "))).toBeTruthy()
})

it("does not use the final test's words before that test has run", async () => {
  serve(async (p) => new Response(JSON.stringify(files[p])))
  render(<FrontDoor periods={["development"]} onTour={vi.fn()} />)
  expect(await screen.findByText("lost 7.3%")).toBeTruthy()
  expect(screen.getByText("The final test has not been run yet.")).toBeTruthy()
  expect(screen.queryByText(/ruled out/)).toBeNull()
})

it("shows its text while the numbers load, and says so if they never come", async () => {
  let fail = () => {}
  serve(() => new Promise((_, reject) => (fail = () => reject(new Error()))))
  render(<FrontDoor periods={["final"]} onTour={vi.fn()} />)
  expect(screen.getByText(/9 currencies against the US dollar/)).toBeTruthy()
  expect(screen.getByText("Loading the results")).toBeTruthy()
  fail()
  expect(
    await screen.findByText("The results could not be loaded.")
  ).toBeTruthy()
  expect(screen.getByText("no result")).toBeTruthy()
})

it("uses the sign and uncertainty of the final test even when practice comes last", async () => {
  serve(
    async (p) =>
      new Response(
        JSON.stringify(
          p === "final"
            ? { ...files.final, total_return: -0.067, mean_daily_high: -0.0001 }
            : files[p]
        )
      )
  )
  render(<FrontDoor periods={["final", "development"]} onTour={vi.fn()} />)
  expect(await screen.findByText("It lost 6.7%.")).toBeTruthy()
  expect(screen.queryByText(/Luck could explain/)).toBeNull()
})
