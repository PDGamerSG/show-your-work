import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { App } from "./app"
import { FakeMarket, checkBooks } from "./lib/fake"
import { bookAt, dummyMarket } from "./lib/dummy"
import { holdings, worthNow } from "./lib/holdings"
import { currentAccount, startAgain } from "./lib/session"

vi.mock("./parts/chart-panel", () => ({ ChartPanel: () => null }))

let wide = true
const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms))
const button = (name: string | RegExp) => screen.getByRole("button", { name })
const rows = () =>
  within(screen.getByRole("table"))
    .getAllByRole("link", { name: /^Trade / })
    .map((a) => a.getAttribute("aria-label")!.replace("Trade ", ""))

beforeEach(async () => {
  wide = true
  vi.useFakeTimers()
  vi.setSystemTime(Date.UTC(2026, 11, 28, 10))
  vi.stubGlobal("matchMedia", () => ({
    matches: wide,
    addEventListener() {},
    removeEventListener() {},
  }))
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    }
  )
  localStorage.clear()
  window.location.hash = "/markets"
  startAgain()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  window.location.hash = ""
})

async function open() {
  render(<App />)
  await settle(50)
}

it("lists all nine currencies, each with a way to trade it", async () => {
  await open()
  expect(rows()).toHaveLength(9)
  const euro = within(screen.getByRole("table")).getByRole("link", {
    name: "Trade Euro",
  })
  expect(euro.getAttribute("href")).toMatch(/\/trade\/EUR_USD$/)
})

it("sorts both ways, and says which way", async () => {
  await open()
  const table = within(screen.getByRole("table"))
  const heading = () => table.getByRole("columnheader", { name: /Market/ })
  fireEvent.click(within(heading()).getByRole("button"))
  expect(heading().getAttribute("aria-sort")).toBe("ascending")
  expect(rows()[0]).toBe("Australian dollar")
  fireEvent.click(within(heading()).getByRole("button"))
  expect(heading().getAttribute("aria-sort")).toBe("descending")
  expect(rows()[0]).toBe("Swiss franc")
})

it("finds a currency by its name, clears the search, and helps when nothing fits", async () => {
  await open()
  const search = screen.getByLabelText("Search markets")
  fireEvent.change(search, { target: { value: "yen" } })
  expect(rows()).toEqual(["Japanese yen"])
  fireEvent.click(button("Clear the search"))
  expect(rows()).toHaveLength(9)
  fireEvent.change(search, { target: { value: "bitcoin" } })
  expect(screen.getByText("No market matches “bitcoin”.")).toBeTruthy()
  fireEvent.click(button("Show all markets"))
  expect(rows()).toHaveLength(9)
})

it("keeps starred markets together", async () => {
  await open()
  fireEvent.click(button("Star British pound"))
  fireEvent.click(button(/Starred \(1\)/))
  expect(rows()).toEqual(["British pound"])
  fireEvent.click(button("Remove the star from British pound"))
  expect(screen.getByText(/Press the star beside a market/)).toBeTruthy()
})

it("shows only what rises, or only what falls", async () => {
  await open()
  fireEvent.click(button("Rising"))
  const up = rows()
  fireEvent.click(button("Falling"))
  const down = rows()
  expect(up.length + down.length).toBe(9)
  expect(up.filter((name) => down.includes(name))).toEqual([])
})

it("adds up what the visitor has, in every currency", async () => {
  const account = currentAccount()
  for (const [symbol, size] of [
    ["EUR_USD", 1000],
    ["JPY_USD", 200_000],
  ] as const) {
    const market = new FakeMarket(dummyMarket(symbol), account)
    const { bids, asks } = bookAt(symbol, Date.now())
    const levels = (side: "bids" | "asks") =>
      [...(side === "bids" ? bids : asks)] as [number, number][]
    market.mirror({ bids, asks, levels })
    market.place({ side: "buy", kind: "market", size, price: null })
  }
  checkBooks(account)
  const held = holdings(account)
  expect(held.map((h) => [h.market.base, h.lots]).sort()).toEqual([
    ["EUR", 1000],
    ["JPY", 200_000],
  ])
  const { total, change } = worthNow(account, held)
  expect(total).toBe(account.cash + held[0].value + held[1].value)
  // Bought at the sellers' price, worth the buyers' price, and two fees.
  expect(change).toBeLessThan(0)
  expect(change).toBeGreaterThan(-10_000_000)
  await open()
  expect(within(screen.getByRole("table")).getByText("200,000")).toBeTruthy()
})

it("says what is missing before it sends an order", async () => {
  window.location.hash = "/trade/EUR_USD"
  await open()
  await settle(600)
  fireEvent.click(button("Buy fake EUR"))
  expect(screen.getByRole("status").textContent).toBe("Enter an amount first.")
  expect(document.activeElement).toBe(screen.getByLabelText("Amount"))
  fireEvent.click(button("Limit"))
  fireEvent.click(button("Buy fake EUR"))
  expect(screen.getByRole("status").textContent).toBe("Enter a price first.")
  expect(currentAccount().fills).toEqual([])
})

it("cancels every waiting order at once, in all markets", async () => {
  window.location.hash = "/trade/EUR_USD"
  await open()
  await settle(600)
  fireEvent.click(button("Limit"))
  for (const price of ["1.01", "1.02"]) {
    fireEvent.change(screen.getByLabelText("Price"), {
      target: { value: price },
    })
    fireEvent.change(screen.getByLabelText("Amount"), {
      target: { value: "100" },
    })
    fireEvent.click(button("Buy fake EUR"))
  }
  expect(currentAccount().orders).toHaveLength(2)
  fireEvent.click(button("Cancel all 2"))
  expect(currentAccount().orders).toEqual([])
  expect(currentAccount().cash).toBe(currentAccount().deposited)
})

it("opens the ticket when a price is pressed on a small screen", async () => {
  wide = false
  window.location.hash = "/trade/EUR_USD"
  await open()
  await settle(600)
  fireEvent.click(button("Order book"))
  expect(screen.queryByRole("dialog")).toBeNull()
  fireEvent.click(screen.getAllByTitle(/^Use .* in your order$/)[0])
  const sheet = within(screen.getByRole("dialog"))
  const price = sheet.getByLabelText<HTMLInputElement>("Price")
  expect(Number(price.value)).toBeGreaterThan(1)
})
