import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { App } from "./app"
import { checkBooks } from "./lib/fake"
import { currentAccount, startAgain } from "./lib/session"

vi.mock("./parts/chart-panel", () => ({ ChartPanel: () => null }))

const asked = vi.fn()
const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms))
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }))

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(Date.UTC(2026, 11, 28, 10))
  vi.stubGlobal(
    "WebSocket",
    class {
      static readonly OPEN = 1
      constructor() {
        asked("socket")
      }
      close() {}
    }
  )
  vi.stubGlobal("fetch", async (url: string) => {
    asked(url)
    throw new Error("offline")
  })
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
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
  window.location.hash = ""
  asked.mockClear()
  startAgain()
})
afterEach(async () => {
  cleanup()
  await vi.advanceTimersByTimeAsync(5000)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it("opens on dummy prices, trades there, and asks no other site", async () => {
  render(<App />)
  await settle(600)
  expect(screen.getByText("Simulated prices, fake money.")).toBeTruthy()
  press("Market")
  type("Amount", "9000")
  press("Buy fake EUR")
  expect(screen.getByRole("status").textContent).toMatch(
    /^Bought 9000 EUR for [\d,.]+ fake USD\.$/
  )
  expect(screen.getByText("What happened")).toBeTruthy()
  expect(screen.getByText("Cost of not waiting")).toBeTruthy()
  checkBooks(currentAccount())
  expect(localStorage.getItem("practice-exchange-dummy")).toBeTruthy()
  await settle(5000)
  expect(asked).not.toHaveBeenCalled()
})

it("has no way to trade in the live half, and keeps the two accounts apart", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {})
  render(<App />)
  await settle(600)
  press("Market")
  type("Amount", "100")
  press("Buy fake EUR")
  act(() => {
    window.location.hash = "/live/trade/BTC_USDC"
    window.dispatchEvent(new HashChangeEvent("hashchange"))
  })
  await settle(600)
  expect(screen.getByText("Live prices, to watch only.")).toBeTruthy()
  expect(screen.getByText(/can be added later/)).toBeTruthy()
  expect(screen.queryByRole("button", { name: /fake/i })).toBeNull()
  expect(asked).toHaveBeenCalled()
  expect(currentAccount().fills).toEqual([])
})

it("opens the list of currencies for an old link to a live market", async () => {
  window.location.hash = "/trade/SOL_USDC"
  render(<App />)
  await settle(100)
  expect(screen.getByRole("heading", { name: "Markets" })).toBeTruthy()
  expect(screen.getAllByText("Euro").length).toBeGreaterThan(0)
  expect(asked).not.toHaveBeenCalled()
})
