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
  expect(document.activeElement?.textContent).toBe(
    "Lock High interest for good?"
  )
  press("Not yet")
  expect(document.activeElement?.textContent).toBe("Open 2017 to 2026")
  press("Open 2017 to 2026")
  press("Lock it and open the years")
  expect(document.activeElement).toBe(heading("The final years, 2017 to 2026"))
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

it("shows no luck mark for one try, however good it looks", async () => {
  await open(
    "on=trend.carry.value.storm.crowd.average.breakout.losers.strong.interest&enter=4&out=CHF.SEK"
  )
  expect(screen.getByText("Luck mark").nextSibling?.textContent).toBe(
    "2 tries needed"
  )
  expect(screen.getByText("Your best").nextSibling?.textContent).toBe("0.35")
  expect(screen.getByText(/One good score proves nothing/).textContent).toMatch(
    /about 0\.29 up or down.*does not show how many tries they made/
  )
  press("Our system")
  await pass(600)
  expect(screen.getByText("Luck mark").nextSibling?.textContent).toBe("0.16")
  expect(screen.getByText(/It beats the mark/).textContent).toMatch(
    /without costs, luck alone.*Costs make that rarer/
  )
})

it("announces a run once, and has no unnamed stop in a chart", async () => {
  await open()
  const spoken = screen.getAllByRole("status")
  expect(spoken.map((s) => s.textContent)).toEqual([
    "Practice return −7.3%. 1 try.",
  ])
  expect(document.querySelector("svg[tabindex]")).toBeNull()
})

it("warns when the browser stores nothing", async () => {
  const broken = vi
    .spyOn(Storage.prototype, "setItem")
    .mockImplementation(() => {
      throw new Error("no storage")
    })
  await open()
  expect(screen.getAllByText(/count and the lock are lost/)).toHaveLength(2)
  broken.mockRestore()
  cleanup()
  forgetSession()
  await open()
  expect(screen.queryByText(/count and the lock are lost/)).toBeNull()
})

it("says that a published system may be known already", async () => {
  await open("on=losers&enter=1")
  expect(screen.getByText(/already shows the final result/)).toBeTruthy()
  cleanup()
  await open("on=losers&enter=1&loss=1")
  expect(screen.queryByText(/already shows the final result/)).toBeNull()
  expect(screen.getByText(/others close to it/)).toBeTruthy()
})

it("counts two settings with the same trades once", async () => {
  await open("on=trend&enter=1&leave=-2")
  expect(heading("1 try so far")).toBeTruthy()
  act(() => {
    window.location.hash = "#/builder?on=trend&enter=1&leave=-3"
  })
  await pass(600)
  expect(
    screen
      .getByRole("slider", { name: "Close when votes fall to" })
      .getAttribute("aria-valuetext")
  ).toBe("−3")
  expect(heading("1 try so far")).toBeTruthy()
})

it("says when the closing votes are lowered", async () => {
  await open("enter=2&leave=3")
  expect(screen.getByText(/You chose to close at 3/)).toBeTruthy()
})

it("keeps focused controls clear of the bars, and tidies up", async () => {
  const { style } = document.documentElement
  await open()
  expect(style.scrollPaddingBottom).toBe("6rem")
  cleanup()
  expect(style.scrollPaddingBottom).toBe("")
})
