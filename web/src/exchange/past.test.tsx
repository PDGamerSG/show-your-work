import { readFileSync } from "node:fs"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { App } from "./app"
import {
  decisionLink,
  digitsOf,
  rowOf,
  yearBefore,
  type PastPrices,
} from "./lib/past"

vi.mock("./lib/past-chart", () => ({
  PastChart: class {
    show() {}
    look() {}
    paint() {}
    destroy() {}
  },
}))

const text = readFileSync("public/data/past_prices.json", "utf8")
const past = JSON.parse(text) as PastPrices
const asked: string[] = []

beforeEach(() => {
  asked.length = 0
  vi.stubGlobal("fetch", async (url: string) => {
    asked.push(url)
    return new Response(text)
  })
  vi.stubGlobal(
    "WebSocket",
    class {
      constructor() {
        asked.push("socket")
      }
    }
  )
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.location.hash = ""
})

async function open(path: string) {
  window.location.hash = path
  render(<App />)
  await screen.findByLabelText(/Pick a day/)
}
const pick = (day: string) =>
  fireEvent.change(screen.getByLabelText(/Pick a day/), {
    target: { value: day },
  })
const link = () =>
  screen
    .getByRole("link", { name: /what our system decided/ })
    .getAttribute("href")

it("shows a real price, how far it moved, and the decision of that day", async () => {
  await open("/past/AUD")
  pick("2008-10-08")
  const row = past.dates.indexOf("2008-10-08")
  const [before, price] = past.prices.AUD.slice(row - 1, row + 1)
  const digits = digitsOf(past.prices.AUD.at(-1)!)
  expect(screen.getByText(`$${price.toFixed(digits)}`)).toBeTruthy()
  const move = Math.abs((price / before - 1) * 100).toFixed(2)
  expect(screen.getByText(`−${move}%`)).toBeTruthy()
  expect(link()).toBe("../dashboard/#day=2008-10-08-AUD&period=development")
})

it("uses the last price before a weekend, and says so", async () => {
  await open("/past/EUR")
  pick("2020-03-15")
  expect(screen.getByText(/Friday 13 Mar 2020, the last price/)).toBeTruthy()
  expect(link()).toBe("../dashboard/#day=2020-03-13-EUR&period=final")
})

it("opens on a day with a decision, for a currency it knows", async () => {
  await open("/past/XYZ")
  expect(link()).toBe("../dashboard/#day=2020-02-19-JPY&period=final")
})

it("has no decision on the last day, and cannot go beyond it", async () => {
  await open("/past/GBP")
  pick("2026-12-24")
  expect(screen.getByText(/The test ended on this day/)).toBeTruthy()
  expect(
    screen.getByRole("button", { name: "Next day" }).hasAttribute("disabled")
  ).toBe(true)
  fireEvent.click(screen.getByRole("button", { name: "Day before" }))
  expect(link()).toContain("2026-12-23-GBP")
})

it("has nothing to trade with, and asks for its own file only", async () => {
  await open("/past/EUR")
  expect(screen.queryByRole("button", { name: /fake|buy|sell/i })).toBeNull()
  expect(asked.filter((a) => !a.endsWith("past_prices.json"))).toEqual([])
})

it("says which of the three sections is open", async () => {
  await open("/past/EUR")
  const nav = screen.getByRole("navigation", { name: "Which prices" })
  const names = [...nav.querySelectorAll("a")].map((a) => [
    a.firstChild?.textContent,
    a.getAttribute("aria-current"),
  ])
  expect(names).toEqual([
    ["Simulated", null],
    ["Historical", "page"],
    ["Latest", null],
  ])
})

it("finds days and years at the edges", async () => {
  await act(async () => {})
  const { dates } = past
  expect(rowOf(dates, "1990-01-01")).toBe(0)
  expect(rowOf(dates, "2100-01-01")).toBe(dates.length - 1)
  expect(yearBefore(dates, 0)).toBeNull()
  const leap = rowOf(dates, "2016-02-29")
  expect(dates[yearBefore(dates, leap)!]).toBe("2015-02-27")
  expect(decisionLink(past, rowOf(dates, "2016-12-30"), "EUR")).toBeNull()
})
