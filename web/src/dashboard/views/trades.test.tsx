import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useEffect, useState } from "react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import { FACTORS } from "@/lib/day"
import { count, money, percent, signedMoney } from "@/lib/format"
import type { Period, Summary } from "@/lib/types"
import practiceSummary from "../../../public/data/development/summary.json?raw"
import finalSummary from "../../../public/data/final/summary.json?raw"
import practiceHalf from "../../../public/data/lab/blotter/development.json?raw"
import finalHalf from "../../../public/data/lab/blotter/final.json?raw"
import { joined } from "../joined"
import { inOrder, nextSort, readOrder } from "../trades/columns"
import { text, toCsv } from "../trades/csv"
import { isBlotter, readBook, type Trade } from "../trades/data"
import { applyPicks, FILTERS, readPicks } from "../trades/filters"
import {
  binRange,
  groupTotals,
  GROUPS,
  histogram,
  luckPoints,
  runningTotal,
  totalsOf,
} from "../trades/totals"
import { PAGE } from "../trades/trade-table"
import Trades from "./trades"

const file = joined(practiceHalf, finalHalf)

const saved = JSON.parse(file)
const books = {
  development: readBook(saved, "development"),
  final: readBook(saved, "final"),
}
const summaries: Record<Period, Summary> = {
  development: JSON.parse(practiceSummary),
  final: JSON.parse(finalSummary),
}
const PERIODS: Period[] = ["development", "final"]

let address: URLSearchParams

function Page({ query, period }: { query: string; period: Period }) {
  const [params, set] = useState(() => new URLSearchParams(query))
  useEffect(() => {
    address = params
  }, [params])
  return (
    <Trades
      period={period}
      params={params}
      setParams={(changes) =>
        set((old) => {
          const next = new URLSearchParams(old)
          for (const [key, value] of Object.entries(changes)) {
            if (value === null) next.delete(key)
            else next.set(key, value)
          }
          return next
        })
      }
    />
  )
}

async function show(query = "", period: Period = "final") {
  vi.stubGlobal("fetch", async () => new Response(file))
  render(<Page query={query} period={period} />)
  await screen.findByRole("region", { name: "Trades" })
}

const press = (name: string | RegExp) =>
  userEvent.click(screen.getByRole("button", { name }))
const rows = () =>
  within(screen.getByRole("region", { name: "Trades" }))
    .getAllByRole("button", { name: /^Trade \d/ })
    .map((b) => Number(b.getAttribute("aria-label")!.match(/\d+/)![0]))
const totals = () => screen.getByLabelText(/^Totals of/).textContent!
const cent = (x: number) => Math.round(x * 100)

const screenIs = (wide: boolean) =>
  vi.stubGlobal("matchMedia", () => ({
    matches: wide,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))

beforeEach(() => {
  forgetAll()
  screenIs(true)
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it("refuses a file with another shape", async () => {
  expect(isBlotter(saved)).toBe(true)
  const short = JSON.parse(file)
  short.periods.final.trades.net.pop()
  expect(isBlotter(short)).toBe(false)
  vi.stubGlobal("fetch", async () => new Response('{"label": ""}'))
  render(<Page query="" period="final" />)
  expect(await screen.findByText(/does not match docs/)).toBeTruthy()
})

it.each(PERIODS)("has the published totals in %s", (period) => {
  const { trades } = books[period]
  const mine = totalsOf(trades)
  const theirs = summaries[period]
  expect([mine.trades, mine.wins]).toEqual([theirs.trades, theirs.wins])
  expect(mine.winRate).toBeCloseTo(theirs.win_rate!, 10)
  expect(mine.averageWin).toBeCloseTo(theirs.average_win!, 1)
  expect(mine.averageLoss).toBeCloseTo(theirs.average_loss!, 1)
  // Each trade is rounded to a cent, so hundreds of them can miss by a dollar or two.
  const room = 0.005 * trades.length
  const earned = theirs.end_balance - theirs.start_balance
  expect(Math.abs(mine.total - earned)).toBeLessThan(room)
  expect(Math.abs(mine.costs - theirs.costs!)).toBeLessThan(room)
})

it("has a bill that adds up for every trade", () => {
  for (const t of [...books.development.trades, ...books.final.trades])
    expect(cent(t.price) + cent(t.interest) - cent(t.costs)).toBe(cent(t.net))
})

it("puts every trade in one group, and a trade under each factor that backed it", () => {
  for (const { trades } of Object.values(books)) {
    for (const { id } of GROUPS) {
      const n = groupTotals(trades, {}, id).reduce(
        (sum, g) => sum + g.totals.trades,
        0
      )
      if (id === "factor") expect(n).toBeGreaterThanOrEqual(2 * trades.length)
      else expect(n).toBe(trades.length)
    }
    for (const id of ["side", "result", "size"]) {
      const filter = FILTERS.find((f) => f.id === id)!
      const parts = filter
        .options(trades)
        .map((o) => applyPicks(trades, { [id]: o.value }).length)
      expect(parts.reduce((a, b) => a + b)).toBe(trades.length)
    }
    const bins = histogram(trades, binRange(trades))
    expect(bins.reduce((n, b) => n + b.count, 0)).toBe(trades.length)
  }
})

it("counts a losing run and a missing loss by hand", () => {
  const made = (nets: number[]) =>
    nets.map((net) => ({ net, won: net > 0, costs: 1 }) as Trade)
  const mixed = totalsOf(made([5, -1, -2, 3, -1]))
  expect([mixed.losingRun, mixed.total, mixed.profitFactor]).toEqual([2, 4, 2])
  expect(totalsOf(made([5])).profitFactor).toBeNull()
  expect(totalsOf([]).winRate).toBeNull()
  expect(luckPoints(100)).toBe(10)
})

it("ends the running total at the total of the matching trades", () => {
  const { trades, dates } = books.final
  const some = applyPicks(trades, { currency: "EUR" })
  const points = runningTotal(trades, some, dates)
  expect(points[points.length - 1].matching).toBeCloseTo(totalsOf(some).total)
  expect(points[points.length - 1].all).toBeCloseTo(totalsOf(trades).total)
  expect(points.every((p, i) => !i || p.time > points[i - 1].time)).toBe(true)
})

it("sorts by every column and keeps every trade", () => {
  const { trades } = books.final
  const order = readOrder("net-down")
  const sorted = inOrder(trades, order)
  expect(sorted[0].net).toBe(Math.max(...trades.map((t) => t.net)))
  expect(new Set(sorted).size).toBe(trades.length)
  expect(nextSort(order.column, order)).toBe("net-up")
  expect(readOrder("nonsense").column.id).toBe("closed")
})

it("writes one safe row for each trade", () => {
  const { trades } = books.final
  const lines = toCsv(trades).split("\r\n")
  expect(lines).toHaveLength(trades.length + 2)
  expect(lines[lines.length - 1]).toBe("")
  const names = lines[0].split(",")
  // No text here holds a quote, so a comma outside quotes splits the cells.
  const cells = lines[1].match(/"[^"]*"|[^,]+|(?<=,)(?=,)/g)!
  expect(cells).toHaveLength(names.length)
  expect(cells[names.indexOf("net_usd")]).toBe(String(trades[0].net))
  expect(cells[names.length - 1]).toBe(`"${trades[0].reason}"`)
  expect(text('a "b", c')).toBe('"a ""b"", c"')
  expect(text("=1+1")).toBe(`"'=1+1"`)
})

it("shows the published totals and draws only one page", async () => {
  await show()
  const s = summaries.final
  for (const part of [
    count(s.trades),
    percent(s.win_rate),
    signedMoney(s.end_balance - s.start_balance),
    money(s.costs),
  ])
    expect(totals()).toContain(part)
  expect(screen.getByText("All 382 trades. No filter is on.")).toBeTruthy()
  expect(rows()).toHaveLength(PAGE)
  await press("More")
  expect(screen.getByText("26 to 50 of 382")).toBeTruthy()
  expect(address.get("page")).toBe("2")
})

it("filters, compares with all trades and clears", async () => {
  await show("page=3")
  await userEvent.selectOptions(screen.getByLabelText("Currency"), "SEK")
  await userEvent.selectOptions(screen.getByLabelText("Side"), "sell")
  const { trades } = books.final
  const some = applyPicks(trades, { currency: "SEK", side: "sell" })
  expect(
    screen.getByText(
      `${some.length} of 382 trades match. 2 filters leave out ${382 - some.length}.`
    )
  ).toBeTruthy()
  expect(totals()).toContain(`All: ${percent(totalsOf(trades).winRate)}`)
  expect(totals()).toContain(signedMoney(totalsOf(some).total))
  expect(screen.getByText(/Too few to mean anything/)).toBeTruthy()
  expect(address.toString()).toBe("currency=SEK&side=sell")
  expect(rows()).toHaveLength(some.length)
  await press("Clear the filters")
  expect(address.toString()).toBe("")
})

it("says that a filter by result cannot show what works", async () => {
  await show("result=won")
  expect(screen.getByText(/known only after they closed/)).toBeTruthy()
  const link = screen.getByRole("link", { name: /same trap as tuning/ })
  expect(link.getAttribute("href")).toBe("#tuning")
})

it("sorts from a heading and says so to a screen reader", async () => {
  await show()
  await press("Net")
  const heading = screen.getByRole("columnheader", { name: "Net" })
  expect(heading.getAttribute("aria-sort")).toBe("descending")
  const best = inOrder(books.final.trades, readOrder("net-down"))
  expect(rows()).toEqual(best.slice(0, PAGE).map((t) => t.id))
  await press("Net")
  expect(heading.getAttribute("aria-sort")).toBe("ascending")
})

it("opens a trade with its bill and links, and steps through the order", async () => {
  await show("sort=net-down")
  const order = inOrder(books.final.trades, readOrder("net-down"))
  await press(new RegExp(`^Trade ${order[0].id},`))
  const panel = screen.getByRole("region", {
    name: new RegExp(`^Trade ${order[0].id}:`),
  })
  expect(panel.textContent).toContain(signedMoney(Math.trunc(order[0].net)))
  expect(panel.textContent).toContain(order[0].reason)
  const day = order[0].decided
  const links = within(panel)
    .getAllByRole("link")
    .map((a) => a.getAttribute("href"))
  expect(links).toEqual([
    `#/overview?day=${day}&period=final`,
    `#day=${day}-${order[0].currency}&period=final`,
  ])
  await press("Next")
  expect(address.get("trade")).toBe(String(order[1].id))
  await press("Previous")
  await press("Close")
  expect(address.has("trade")).toBe(false)
  expect(document.activeElement?.id).toBe(`trade-${order[0].id}`)
})

it("opens a trade over the page on a small screen, and Escape closes it", async () => {
  screenIs(false)
  await show()
  await press(/^Trade 380,/)
  expect(
    screen.getByRole("dialog", { name: "Sell Swedish krona" })
  ).toBeTruthy()
  await userEvent.keyboard("{Escape}")
  expect(screen.queryByRole("dialog")).toBeNull()
  expect(address.has("trade")).toBe(false)
})

it("turns the table to the page of the trade in the address", async () => {
  await show("trade=1&sort=number-down")
  expect(rows()).toContain(1)
  expect(screen.getByText("376 to 382 of 382")).toBeTruthy()
})

it("groups, and a press on a group sets the filter", async () => {
  await show("", "development")
  await press("Factor")
  const names = FACTORS.map(({ name }) => name)
  expect(names.every((name) => screen.getByRole("button", { name }))).toBe(true)
  await press("Value")
  expect(address.get("factor")).toBe("value")
  const some = applyPicks(books.development.trades, { factor: "value" })
  expect(screen.getByText(new RegExp(`^${some.length} of 568`))).toBeTruthy()
  await press("Value")
  expect(address.has("factor")).toBe(false)
})

it("downloads the matching trades in the order of the table", async () => {
  await show("currency=EUR&sort=net-up")
  let blob: Blob | undefined
  let name = ""
  vi.stubGlobal(
    "URL",
    Object.assign(URL, {
      createObjectURL: (b: Blob) => ((blob = b), "blob:x"),
      revokeObjectURL: () => {},
    })
  )
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement
  ) {
    name = this.download
  })
  await press("Download CSV")
  const euros = inOrder(
    applyPicks(books.final.trades, { currency: "EUR" }),
    readOrder("net-up")
  )
  expect(name).toBe(`trademaster-trades-final-test-${euros.length}.csv`)
  expect(blob!.size).toBe(toCsv(euros).length)
})

it("survives nonsense in the address and an empty result", async () => {
  await show(
    "currency=XXX&year=1850&size=big&sort=%25&page=999&trade=-4&group=moon"
  )
  expect(screen.getByText("All 382 trades. No filter is on.")).toBeTruthy()
  expect(rows()).toHaveLength(PAGE)
  cleanup()
  const { trades } = books.final
  const none = new URLSearchParams("exit=stop&result=won")
  expect(applyPicks(trades, readPicks(none, trades))).toHaveLength(0)
  vi.stubGlobal("fetch", async () => new Response(file))
  render(<Page query={none.toString()} period="final" />)
  expect(await screen.findByText("No trade matches")).toBeTruthy()
})
