import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import { OneTrade } from "./story"

const steps = ["Why", "Plan", "Order", "Held", "Closed", "Bill", "Result"]
const story = (id: string, title: string) => ({
  id,
  title,
  picked: `Button for ${title}`,
  why_picked: "By a rule.",
  currency: "JPY",
  side: "SELL",
  decided: "2012-01-03",
  opened: "2012-01-04",
  closed: "2012-01-06",
  votes: [-1, 0, -1, 0, 0],
  readings: ["Down over 2 of 3 periods", "r2", "8.00% above", "r4", "r5"],
  steps: steps.map((s) => ({ title: s, text: `${s} text` })),
  bill: [
    { name: "Price change", amount: -10.5 },
    { name: "Charge on 2 orders", amount: -2 },
  ],
  net_pnl: -12.5,
  planned_loss: 100,
  lesson: "A lesson.",
  per: 100,
  entry: 1.3,
  stop: 1.35,
  exit: 1.31,
  dates: ["2012-01-02", "2012-01-03", "2012-01-04", "2012-01-05", "2012-01-06"],
  prices: [1.29, null, 1.3, 1.32, 1.31],
})

const answer = (content: unknown) =>
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify(content)))

beforeEach(forgetAll)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("tells seven steps, a bill with its total, and the lesson", async () => {
  answer([story("a", "First"), story("b", "Second")])
  render(<OneTrade period="final" followed={null} onFollow={() => {}} />)
  const told = await screen.findByRole("article", { name: "First" })
  for (const s of steps)
    expect(within(told).getByText(`${s} text`)).toBeTruthy()
  expect(within(told).getByText("−$12.50")).toBeTruthy()
  expect(within(told).getByText("A lesson.")).toBeTruthy()
  // Only the factors that took a side are listed.
  expect(within(told).getByText(/Down over 2 of 3/)).toBeTruthy()
  expect(within(told).queryByText(/r2/)).toBeNull()
  expect(within(told).getByText(/Dollars for 100 Japanese yen/)).toBeTruthy()
})

it("shows the trade that was asked for, and asks for another", async () => {
  answer([story("a", "First"), story("b", "Second")])
  const onFollow = vi.fn()
  render(<OneTrade period="final" followed="b" onFollow={onFollow} />)
  await screen.findByRole("article", { name: "Second" })
  await userEvent.click(
    screen.getByRole("button", { name: "Button for First" })
  )
  expect(onFollow).toHaveBeenCalledWith("a")
})

it("says so when there was no trade", async () => {
  answer([])
  render(<OneTrade period="final" followed="a" onFollow={() => {}} />)
  expect(await screen.findByText("No trade to follow")).toBeTruthy()
})
