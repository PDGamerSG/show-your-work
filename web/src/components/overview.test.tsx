import { readFileSync } from "node:fs"
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { FakesBeaten, Overview, Ticker } from "@/components/overview"
import { forgetAll } from "@/lib/data"
import { count, money, signedPercent } from "@/lib/format"
import type { Equity, Factor, Period, Summary } from "@/lib/types"

const read = <T,>(name: string): T =>
  JSON.parse(readFileSync(`public/data/${name}.json`, "utf8"))

beforeEach(() => {
  forgetAll()
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
  vi.stubGlobal(
    "fetch",
    async (url: string) =>
      new Response(
        readFileSync(`public/${url.slice(url.indexOf("data/"))}`, "utf8")
      )
  )
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const periods: Period[] = ["development", "final"]

it.each(periods)("opens on our own balance, as saved, in %s", async (p) => {
  render(<Overview period={p} />)
  const own = await screen.findByRole("button", { name: /This system/ })
  expect(own.getAttribute("aria-pressed")).toBe("true")
  const summary = read<Summary>(`${p}/summary`)
  expect(own.textContent).toContain(signedPercent(summary.total_return))
  expect(screen.getByText(money(summary.end_balance))).toBeTruthy()
})

it("shows a simple choice when it is picked", async () => {
  render(<Overview period="final" />)
  fireEvent.click(await screen.findByRole("button", { name: /Hold all nine/ }))
  const { hold_all } = read<Equity>("final/equity")
  expect(screen.getByText(money(hold_all.at(-1)))).toBeTruthy()
  expect(screen.getByRole("group").getAttribute("aria-label")).toMatch(
    /^Line chart. Hold all nine went from/
  )
})

it.each(periods)(
  "gives each factor its own count and verdict, in %s",
  async (p) => {
    render(<FakesBeaten period={p} />)
    const rows = await screen.findAllByRole("listitem")
    const factors = read<Factor[]>(`${p}/factors`)
    expect(rows).toHaveLength(factors.length)
    factors.forEach((f, i) => {
      const row = within(rows[i])
      expect(row.getByText(f.name)).toBeTruthy()
      expect(
        row.getByText(`${count(f.fakes_beaten)} of ${count(f.fakes)}`)
      ).toBeTruthy()
      expect(row.getByText(f.verdict)).toBeTruthy()
    })
  }
)

it("reads its line of numbers from the summary", async () => {
  render(<Ticker period="final" />)
  const s = read<Summary>("final/summary")
  expect(await screen.findByText(`${s.months_hit} of ${s.months}`)).toBeTruthy()
  expect(screen.getByText(count(s.trades))).toBeTruthy()
})
