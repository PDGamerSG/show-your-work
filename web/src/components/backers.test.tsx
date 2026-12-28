import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { backersAnswer, backersHeading } from "@/lib/backers"
import { forgetAll } from "@/lib/data"
import type { Backer, Backers as BackersData, FactorId } from "@/lib/types"
import { Backers } from "./backers"

const row = (factor: FactorId, backed: number, with_one_other = 0): Backer => ({
  factor,
  had_view: backed + 1,
  backed,
  needed: backed - 1,
  against: 1,
  with_one_other,
})
const data = (trades: number, rows: Backer[]): BackersData => ({
  label: "Looked at after the final result.",
  trades,
  enter_votes: 2,
  rows,
})
const show = (b: unknown) => {
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify(b)))
  render(<Backers period="final" />)
}

beforeEach(forgetAll)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("puts the answer in the heading and says the weakness and the label", async () => {
  show(data(20, [row("trend", 18, 15), row("storm", 3)]))
  expect(
    await screen.findByRole("heading", {
      name: "Trend backed 18 of the 20 trades",
    })
  ).toBeTruthy()
  expect(
    screen.getByText(/In 15 of the 20 trades, only Trend and one other/)
  ).toBeTruthy()
  expect(screen.getByText(/That is a weakness/)).toBeTruthy()
  expect(screen.getByText(/does not replay the account/)).toBeTruthy()
  expect(screen.getByText(/Looked at after the final result/)).toBeTruthy()
  const trend = screen.getByRole("row", { name: /^Trend/ })
  expect(trend.textContent).toBe("Trend1995%1890%1785%15%")
})

it("follows the data when another factor leads and no pair makes most trades", () => {
  const b = data(20, [row("trend", 5, 5), row("value", 12, 8)])
  expect(backersHeading(b)).toBe("Value backed 12 of the 20 trades")
  expect(backersAnswer(b)).toMatch(/In 8 of the 20 trades, only Value/)
  expect(backersAnswer(b)).toMatch(/Trend backed the fewest, 5\./)
  expect(backersAnswer(b)).not.toMatch(/weakness/)
})

it("divides nothing by zero", async () => {
  show(data(0, [{ ...row("trend", 0), had_view: 0, needed: 0, against: 0 }]))
  expect(await screen.findByText("No trades to count")).toBeTruthy()
  expect(document.body.textContent).not.toMatch(/NaN|Infinity/)
})

it("refuses a file with another shape", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  show({ label: "", trades: 3, enter_votes: 2, rows: [{ factor: "trend" }] })
  expect(
    await screen.findByText(/does not match docs\/WEB_DATA.md/)
  ).toBeTruthy()
})
