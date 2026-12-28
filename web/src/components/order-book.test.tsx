import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import { OrderBook } from "./order-book"

const FILES: Record<string, unknown> = {
  "real_order.json": {
    label: "After",
    filled: "2021-04-14",
    side: "SELL",
    euros: 226155.96,
    price: 1.1964,
    dollars: 270572.99,
    charge_bp: 2,
    charge: 54.11,
    largest_any: 274651.24,
  },
  "worse_fills.json": {
    label: "After",
    charged: 2.5,
    traded: 142301463,
    rows: [0.12, 0.1, 0.08, 0.05, 0.03, 0.01, -0.02].map((r, extra) => ({
      extra,
      total_return: r,
    })),
    gone_at: 6,
  },
}

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    async (url: string) =>
      new Response(JSON.stringify(FILES[url.split("/").at(-1)!]))
  )
  Element.prototype.scrollIntoView = vi.fn()
  render(<OrderBook period="final" />)
})
afterEach(() => {
  cleanup()
  forgetAll()
  vi.unstubAllGlobals()
})

const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }))
const happened = () => document.querySelector("[data-story]")!.textContent
const line = (name: string) =>
  within(screen.getByRole("list", { name }))
    .getAllByRole("listitem")
    .map((item) => item.textContent)

it("trades with the first in line, and says so", () => {
  press("Buy a little")
  press("Place my order")
  expect(happened()).toContain("You buy 3 from Ana at 1.1001.")
  expect(line("Waiting to sell at 1.1001")).toEqual(["Ana 2", "Ben 10"])
})

it("walks to a worse price when the best one runs out", () => {
  press("Buy a lot")
  press("Place my order")
  expect(happened()).toContain("You buy 5 from Ana at 1.1001.")
  expect(happened()).toContain("You buy 12 from Esha at 1.1002.")
  expect(happened()).toContain("You buy 3 from Finn at 1.1002.")
  expect(happened()).toContain("On average you paid 1.10015 for 30.")
})

it("puts a waiting order at the back of the line, and lets it go", () => {
  press("Wait in line")
  press("Place my order")
  expect(happened()).toContain("third in line with 14 ahead")
  expect(line("Waiting to buy at 1.1000")).toEqual(["Cara 8", "Dev 6", "You 4"])
  press("Cancel my buy of 4 at 1.1000")
  expect(line("Waiting to buy at 1.1000")).toEqual(["Cara 8", "Dev 6"])
  press("Step back")
  expect(line("Waiting to buy at 1.1000")).toHaveLength(3)
})

it("reaches the visitor after the people ahead", () => {
  press("Wait in line")
  press("Place my order")
  for (let i = 0; i < 5; i++) press("Let someone else act")
  expect(happened()).toMatch(/to you at 1\.1000/)
})

it("does nothing when all or nothing cannot be met", () => {
  press("Ask for too much")
  press("Place my order")
  expect(happened()).toContain("Refused.")
  expect(line("Waiting to sell at 1.1001")).toEqual(["Ana 5", "Ben 10"])
})

it("never lets the visitor trade with themselves", () => {
  press("Wait in line")
  press("Place my order")
  press("Sell")
  press("Market")
  fireEvent.change(screen.getByLabelText("Size"), { target: { value: "20" } })
  press("Place my order")
  expect(happened()).toContain("Nobody may trade with themselves.")
})

it("refuses a size or price that makes no sense", () => {
  fireEvent.change(screen.getByLabelText("Size"), { target: { value: "0" } })
  expect(screen.getByText("A whole number from 1 to 1000.")).toBeTruthy()
  expect(
    screen
      .getByRole("button", { name: "Place my order" })
      .hasAttribute("disabled")
  ).toBe(true)
})

it("sends the real order into a fresh book, beside what the test charged", async () => {
  press("Buy a lot")
  press("Place my order")
  fireEvent.click(
    await screen.findByRole("button", { name: "Send it into a fresh book" })
  )
  expect(happened()).toContain("You sell 3 to Cara at 1.1000.")
  expect(line("Waiting to sell at 1.1001")).toEqual(["Ana 5", "Ben 10"])
  expect(screen.getByText("$54.11")).toBeTruthy()
  expect(screen.getByText("$12.30")).toBeTruthy()
})

it("says how much worse fills could get", async () => {
  expect(
    await screen.findByText(
      "Final test: the profit is gone when every order is 6 worse."
    )
  ).toBeTruthy()
  expect(screen.getByText("+1.0%")).toBeTruthy()
})
