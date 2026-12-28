import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { TradeScreen } from "./parts/trade-screen"
import { currentAccount, startAgain } from "./lib/session"
import { checkBooks, START_MONEY } from "./lib/fake"
import { TRADING } from "./lib/modes"

vi.mock("./parts/chart-panel", () => ({ ChartPanel: () => null }))

/** Stands in for the live feed. */
class Line {
  static all: Line[] = []
  static readonly OPEN = 1
  readyState = 0
  sent: string[] = []
  onopen: (() => void) | null = null
  onmessage: ((e: { data: string }) => void) | null = null
  onclose: (() => void) | null = null
  constructor() {
    Line.all.push(this)
  }
  send(text: string) {
    this.sent.push(text)
  }
  close() {
    this.readyState = 3
  }
  open() {
    this.readyState = 1
    this.onopen?.()
  }
  depth(U: number, u: number, b: string[][], a: string[][]) {
    const data = { e: "depth", U, u, b, a }
    this.say(JSON.stringify({ stream: "depth.200ms.SOL_USDC", data }))
  }
  say(data: string) {
    this.onmessage?.({ data })
  }
}

let last = 10
const asked: string[] = []
const answers: Record<string, () => unknown> = {
  market: () => ({
    filters: { price: { tickSize: "0.01" }, quantity: { stepSize: "0.01" } },
  }),
  depth: () => ({
    lastUpdateId: String(last),
    bids: [["58.00", "10"]],
    asks: [
      ["59.00", "3"],
      ["60.00", "50"],
    ],
  }),
  tickers: () => [],
  trades: () => [],
}

const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms))
const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }))
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
const said = () => screen.getByRole("status").textContent

beforeEach(() => {
  vi.useFakeTimers()
  Line.all = []
  asked.length = 0
  last = 10
  vi.stubGlobal("WebSocket", Line)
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
  vi.stubGlobal("fetch", async (url: string) => {
    const path = /backpack\/(\w+)/.exec(url)![1]
    asked.push(path)
    return Response.json(answers[path]())
  })
  localStorage.clear()
  // Live trading is off on the site. These tests keep it working for the day it is turned on.
  TRADING.live = true
  window.location.hash = "/live/trade/SOL_USDC"
  startAgain()
})
afterEach(async () => {
  cleanup()
  await vi.advanceTimersByTimeAsync(5000)
  vi.useRealTimers()
  TRADING.live = false
  vi.unstubAllGlobals()
})

async function open() {
  render(<TradeScreen symbol="SOL_USDC" />)
  await settle()
  Line.all[0].open()
  await settle(100)
}

it("buys at real prices with fake money, and keeps it after a reload", async () => {
  await open()
  press("Market")
  type("Amount", "4")
  press("Buy fake SOL")
  // 3 at $59 and 1 at $60.
  expect(said()).toBe("Bought 4.00 SOL for 237.00 fake USDC.")
  checkBooks(currentAccount())
  expect(JSON.parse(localStorage.getItem("practice-exchange")!)).toEqual(
    currentAccount()
  )
  expect(asked).not.toContain("order")
})

it("never sends anything but requests to listen", async () => {
  await open()
  press("Market")
  type("Amount", "1")
  press("Buy fake SOL")
  for (const text of Line.all.flatMap((l) => l.sent))
    expect(JSON.parse(text).method).toMatch(/^(UN)?SUBSCRIBE$/)
})

it("marks a waiting order, fills it when the real price arrives, and frees the rest", async () => {
  await open()
  press("Limit")
  type("Price", "58.50")
  type("Amount", "2")
  press("Buy fake SOL")
  expect(said()).toBe("2.00 SOL waits in the book.")
  expect(screen.getByText("You")).toBeTruthy()
  act(() => Line.all[0].depth(11, 11, [], [["58.40", "5"]]))
  expect(currentAccount().orders).toHaveLength(0)
  expect(currentAccount().fills[0]).toMatchObject({ price: 5850, size: 200 })
})

it("pauses trading when the line goes quiet, then starts from a new copy", async () => {
  await open()
  expect(screen.getByRole("button", { name: "Buy fake SOL" })).toBeTruthy()
  await settle(18_000)
  const waiting = screen.getByRole("button", {
    name: "Waiting for prices",
  })
  expect(waiting.hasAttribute("disabled")).toBe(true)
  await settle(1_500)
  expect(Line.all).toHaveLength(2)
  last = 40
  Line.all[1].open()
  await settle(100)
  expect(screen.getByRole("button", { name: "Buy fake SOL" })).toBeTruthy()
})

it("asks for a new copy when an update was missed", async () => {
  await open()
  const before = asked.filter((p) => p === "depth").length
  last = 30
  act(() => Line.all[0].depth(25, 26, [], []))
  await settle(100)
  expect(asked.filter((p) => p === "depth").length).toBe(before + 1)
  expect(screen.getByRole("button", { name: "Buy fake SOL" })).toBeTruthy()
})

it("shrugs off a message it cannot read", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {})
  await open()
  act(() => Line.all[0].say("not json"))
  act(() => Line.all[0].say('{"id":1,"result":null}'))
  expect(screen.getByRole("button", { name: "Buy fake SOL" })).toBeTruthy()
})

it("says so when there are no prices, and can try again", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {})
  const working = answers.market
  answers.market = () => {
    throw new Error("offline")
  }
  render(<TradeScreen symbol="SOL_USDC" />)
  await settle(100)
  expect(screen.getByRole("button", { name: "No prices" })).toBeTruthy()
  answers.market = working
  fireEvent.click(screen.getAllByRole("button", { name: "Try again" })[0])
  await settle(100)
  Line.all[0].open()
  await settle(100)
  expect(screen.getByRole("button", { name: "Buy fake SOL" })).toBeTruthy()
})

it("starts again with a clean account and an empty line", async () => {
  await open()
  press("Limit")
  type("Price", "50")
  type("Amount", "2")
  press("Buy fake SOL")
  act(() => startAgain())
  expect(currentAccount().cash).toBe(START_MONEY)
  expect(screen.queryByText("You")).toBeNull()
})

it("only shows live prices while live trading is off", async () => {
  TRADING.live = false
  await open()
  expect(screen.getByText("Live book")).toBeTruthy()
  expect(screen.queryByRole("button", { name: /fake/ })).toBeNull()
  expect(currentAccount().fills).toEqual([])
})
