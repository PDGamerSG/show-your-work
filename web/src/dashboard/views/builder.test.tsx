import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import text from "../../../public/data/lab/pack.json?raw"
import { forgetAll } from "@/lib/data"
import { forgetSession, STORE } from "../builder/session"
import { useRoute } from "../route"
import View from "./builder"

function Page() {
  const { period, params, setParams } = useRoute()
  return <View {...{ period, params, setParams }} />
}

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

async function open(query = "") {
  window.history.replaceState(null, "", `#/builder?${query}`)
  render(<Page />)
  await pass(50)
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal("fetch", async () => new Response(text))
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
  sessionStorage.clear()
  forgetSession()
  forgetAll()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }))
const heading = (name: string | RegExp) => screen.getByRole("heading", { name })
const row = (table: RegExp, name: string) =>
  Array.from(
    screen.getByRole("table", { name: table }).querySelectorAll("tbody tr")
  )
    .find((r) => r.querySelector("th")?.textContent === name)!
    .textContent!.slice(name.length)

it("opens on our system, with the published practice result", async () => {
  await open()
  expect(row(/practice/, "Return")).toBe("−7.3%−7.3%")
  expect(row(/practice/, "Trades")).toBe("568568")
  expect(heading("1 try so far")).toBeTruthy()
})

it("counts a system once, and only after it settles", async () => {
  await open()
  press("Follow the price")
  await pass(100)
  press("High interest")
  await pass(100)
  expect(heading("1 try so far")).toBeTruthy()
  await pass(600)
  expect(heading("2 tries so far")).toBeTruthy()
  press("Our system")
  await pass(600)
  expect(heading("2 tries so far")).toBeTruthy()
})

it("keeps the final years shut until one system is locked, and marks what comes after", async () => {
  await open("on=interest&enter=1")
  expect(screen.queryByRole("table", { name: /both periods/ })).toBeNull()
  press("Open 2017 to 2026")
  expect(screen.queryByRole("table", { name: /both periods/ })).toBeNull()
  press("Lock it and open the years")
  expect(row(/both periods/, "Trades")).toBe("7274382")
  expect(row(/both periods/, "Return")).toMatch(/\+12\.4%$/)
  expect(screen.getByText(/used up/)).toBeTruthy()
  const tuning = screen.getByRole("link", { name: /tuning/ })
  expect(tuning.getAttribute("href")).toBe("../#tuning")

  press("Recent losers")
  await pass(600)
  expect(screen.getByText("After looking")).toBeTruthy()
  // The lock and the marks outlive the page.
  cleanup()
  forgetSession()
  await open()
  expect(screen.getByText(/used up/)).toBeTruthy()
  expect(screen.queryByRole("button", { name: /Open 2017/ })).toBeNull()
})

it.each([
  ["on=", /Every signal is off/],
  ["on=trend&enter=5", /only 1 signal can vote/],
  ["on=strong&enter=1&out=JPY.GBP.CHF.AUD.NZD.CAD.SEK.NOK", /never traded/],
  [
    "on=average&enter=1&average=50&loss=2&jump=6&cap=100&gross=300&net=300",
    /stopped for good/,
  ],
])("survives %s", async (query, words) => {
  await open(query)
  expect(screen.getAllByText(words).length).toBeGreaterThan(0)
  expect(screen.queryByText(/could not be loaded/)).toBeNull()
})

it("does not count or lock a system that never trades", async () => {
  await open("on=")
  expect(heading("No tries so far")).toBeTruthy()
  const button = screen.getByRole("button", { name: "Open 2017 to 2026" })
  expect((button as HTMLButtonElement).disabled).toBe(true)
})

it("starts again when the browser kept something else", async () => {
  sessionStorage.setItem(STORE, '{"tries":[{"key":3}],"locked":7}')
  await open()
  expect(heading("1 try so far")).toBeTruthy()
})
