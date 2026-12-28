import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import { leavingTitle, tradesAnswer, yearsAnswer } from "@/lib/leaving-out"
import type { LeavingOut as Facts, Period } from "@/lib/types"
// The published files, so these tests also hold the words to their numbers.
import practiceFile from "../../public/data/development/leaving_out.json?raw"
import finalFile from "../../public/data/final/leaving_out.json?raw"
import { LeavingOut } from "./leaving-out"

const final: Facts = JSON.parse(finalFile)

const show = async (body: string, period: Period = "final") => {
  vi.stubGlobal("fetch", async () => new Response(body))
  const view = render(<LeavingOut period={period} />)
  await screen.findAllByRole("heading", { level: 3 })
  return view.container.textContent
}
const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }))

beforeEach(forgetAll)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("shows every currency and year before anything is picked", async () => {
  const text = await show(finalFile)
  const [currencies, years] = screen.getAllByRole("table")
  // A heading row, nothing left out, then each one.
  expect(within(currencies).getAllByRole("row")).toHaveLength(1 + 1 + 9)
  expect(within(years).getAllByRole("row")).toHaveLength(1 + 1 + 10)
  expect(text).toContain("Why 2017 matters")
  expect(text).toContain("Without 2017, the yearly average is +0.92%")
  expect(text).toContain("−0.73% to +2.54%, which includes zero")
  expect(text).toContain("between +9.8% and +12.9%")
  expect(text).toContain("between +0.78% and +1.54%")
  expect(text).toContain("includes zero whichever year is left out")
  expect(text).toContain("Looked at after the final result")
})

it("says what is left when the visitor takes one away", async () => {
  await show(finalFile)
  const [currency, year] = screen.getAllByRole("status")
  expect(currency.textContent).toContain("it made 12.4% in 382 trades")
  await press("Euro")
  expect(currency.textContent).toContain(
    "Without the euro, it made 10.0% in 327 trades"
  )
  expect(screen.getByRole("row", { name: /EUR.*your pick/ })).toBeTruthy()
  await press("2025")
  expect(year.textContent).toContain(
    "Without 2025, the yearly average is +1.54%"
  )
  expect(year.textContent).toContain("−0.07% to +3.21%, which includes zero")
})

it("has its own true words for the losing practice years", async () => {
  const text = await show(practiceFile, "development")
  expect(text).not.toContain("Why 2017 matters")
  expect(text).toContain("No single currency or year explains the loss")
  expect(text).toContain("lost $72,958, so there is no profit to share out")
  expect(text).not.toContain("add up to the whole profit")
})

it("takes the title from the data when one thing does carry the profit", () => {
  expect(leavingTitle(final)).toBe(
    "No single currency or year explains the profit"
  )
  const hangs = structuredClone(final)
  hangs.currencies[0].total_return = -0.02
  hangs.years[1].yearly = -0.001
  expect(leavingTitle(hangs)).toBe(
    "The profit is gone without the euro, or without 2018"
  )
})

it("does not sell a year that moves the range off zero", () => {
  const kind = structuredClone(final)
  kind.years[8].low = 0.001
  expect(yearsAnswer(kind)).toMatch(/only without 2025.*proves nothing/)
})

it("counts the trades behind the profit, and takes away the worst ones too", () => {
  expect(tradesAnswer(final).join(" ")).toBe(
    "Partly. The 9 best of 382 trades add up to the whole profit. " +
      "Without the 10 best, it would have lost $13,968. But that keeps every bad trade, so it is not a fair test. Without the 10 best and the 10 worst, it would have made $46,329."
  )
})

it("refuses a file with another shape", async () => {
  vi.stubGlobal("fetch", async () => new Response('{"label": "", "years": []}'))
  render(<LeavingOut period="final" />)
  expect(await screen.findByText(/does not match docs/)).toBeTruthy()
})
