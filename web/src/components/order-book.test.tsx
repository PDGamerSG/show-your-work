import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react"
import { afterEach, beforeEach, expect, it } from "vitest"
import { OrderBook } from "./order-book"

beforeEach(() => render(<OrderBook />))
afterEach(cleanup)

const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }))
const happened = () => screen.getByRole("status").textContent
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
