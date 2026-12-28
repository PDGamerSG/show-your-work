import { holdUntilNext } from "../overview/chart"
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import { date, percent, signedMoney } from "@/lib/format"
import type {
  Day,
  Equity,
  Limits,
  Month,
  Period,
  Summary,
  Trade,
} from "@/lib/types"
// The published files, so these tests also hold the screen to its numbers.
import practiceHalf from "../../../public/data/lab/board/development.json?raw"
import finalHalf from "../../../public/data/lab/board/final.json?raw"
import { joined } from "../joined"
import {
  fallOn,
  isBoard,
  lineOn,
  openBook,
  upTo,
  usesOn,
  yearOn,
  type BoardFile,
} from "../overview/board"
import { Clock } from "../overview/clock"
import { shortDetail } from "../overview/everything"
import { filtered, limitNote } from "../overview/words"
import { useRoute } from "../route"
import Overview from "./overview"

const boardFile = joined(practiceHalf, finalHalf)

const files = import.meta.glob<string>(
  [
    "../../../public/data/*/{equity,months,summary,trades,limits,factors}.json",
    "../../../public/data/*/days/{2008,2020}.json",
    "../../../public/data/lab/*.json",
    "../../../public/data/lab/*/*.json",
  ],
  { query: "?raw", import: "default" }
)
const raw = (path: string) => files[`../../../public/data/${path}`]()
const saved = async <T,>(path: string) => JSON.parse(await raw(path)) as T

const board: BoardFile = JSON.parse(boardFile)
const PERIODS: Period[] = ["development", "final"]
const books = {
  development: openBook(board, "development"),
  final: openBook(board, "final"),
}

let asked: string[] = []

/** The view, joined to the address the way the shell does it. */
function Page() {
  const { period, params, setParams } = useRoute()
  return (
    <Overview
      key={period}
      period={period}
      params={params}
      setParams={setParams}
    />
  )
}

async function open(query = "period=final") {
  window.history.replaceState(null, "", `#/overview?${query}`)
  const view = render(<Page />)
  await screen.findByRole("slider", {}, { timeout: 5000 })
  return view.container
}

const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }))
const day = () => new URLSearchParams(location.hash.split("?")[1]).get("day")
const slider = () => screen.getByRole("slider").getAttribute("aria-valuetext")
const log = () =>
  within(screen.getByRole("region", { name: /Events up to this day/ }))

beforeEach(() => {
  forgetAll()
  asked = []
  vi.stubGlobal("fetch", async (url: string) => {
    const path = url.split("data/")[1]
    asked.push(path)
    return new Response(await raw(path))
  })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

// The numbers.

it("refuses a file with a missing day", () => {
  expect(isBoard(board)).toBe(true)
  const short = structuredClone(board)
  short.final.balance.pop()
  expect(isBoard(short)).toBe(false)
})

it("shows the published votes, action and size on every day of two years", async () => {
  for (const [period, year] of [
    ["development", "2008"],
    ["final", "2020"],
  ] as const) {
    const book = books[period]
    const days = await saved<Record<string, Day>>(`${period}/days/${year}.json`)
    const wrong: string[] = []
    for (const [when, entry] of Object.entries(days)) {
      const row = book.dates.indexOf(when)
      entry.currencies.forEach((d, j) => {
        const line = lineOn(book, j, row)
        const action = { BUY: 1, SELL: -1, "STAY OUT": 0 }[d.action]
        const size =
          line.plan === "hold"
            ? line.held
            : (book.orders
                .get(row)
                ?.filter((o) => o.currency === d.currency && o.kind === "open")
                .map((o) => o.side * o.size)[0] ?? 0)
        const same =
          line.votes.join() === d.votes.join() &&
          line.net === d.net_votes &&
          line.action === action &&
          (line.plan === "halve" ||
            Math.abs((size ?? 0) - (d.weight ?? 0)) < 0.0001)
        if (!same) wrong.push(`${when} ${d.currency}`)
      })
      const factor = { full: 1, half: 0.5, paused: 0, stopped: 0 }
      if (factor[book.steps[row]] !== entry.size_factor) wrong.push(when)
    }
    expect(wrong).toEqual([])
  }
})

it.each(PERIODS)(
  "agrees with the published balance, falls, months and totals of %s",
  async (period) => {
    const book = books[period]
    const equity = await saved<Equity>(`${period}/equity.json`)
    equity.dates.forEach((when, i) => {
      const row = book.dates.indexOf(when)
      expect(book.balance[row]).toBe(equity.system[i])
      expect(fallOn(book, row)).toBeCloseTo(-equity.drawdown[i]!, 4)
    })
    // The last day of each year knows the whole year.
    const ends = book.dates.flatMap((d, i) =>
      book.dates[i + 1]?.slice(0, 4) === d.slice(0, 4) ? [] : [i]
    )
    const years = ends.map((row) => yearOn(book, row))
    const months = await saved<Month[]>(`${period}/months.json`)
    expect(
      years.flatMap((y) => y.months).map((m) => [m.month, m.hit, m.finished])
    ).toEqual(months.map((m) => [m.month, m.hit, true]))
    const summary = await saved<Summary>(`${period}/summary.json`)
    const sum = (key: "costs" | "closed" | "wins") =>
      years.reduce((n, y) => n + y[key], 0)
    expect(sum("closed")).toBe(summary.trades)
    expect(sum("wins")).toBe(summary.wins)
    expect(Math.abs(sum("costs") - summary.costs!)).toBeLessThan(5)
    // No pause happened, so one peak serves all three lines of the lower chart.
    expect(book.steps).not.toContain("paused")
  }
)

it.each(PERIODS)(
  "reaches the published peak of each limit in %s",
  async (p) => {
    const { rows } = await saved<Limits>(`${p}/limits.json`)
    const all = books[p].dates.map((_, row) => usesOn(books[p], row))
    for (const [i, name] of [
      [0, "All positions"],
      [1, "Net dollars"],
      [3, "Loss in a day"],
      [4, "Loss this month"],
    ] as const) {
      const published = rows.find((r) => r.name === name)!
      const highest = Math.max(...all.map((uses) => uses[i].used))
      expect(highest).toBeCloseTo(published.peak, 4)
      const row = all.findIndex((uses) => uses[i].used === highest)
      expect(books[p].dates[row]).toBe(published.date)
    }
  }
)

it("tells every trade once as opened and once as closed, with its own profit", async () => {
  const trades = await saved<Trade[]>("final/trades.json")
  const { happenings, dates } = books.final
  const closed = happenings.filter((h) => h.kind === "closed")
  expect(filtered(happenings, "trades")).toHaveLength(2 * trades.length)
  expect(
    new Set(closed.map((h) => `${dates[h.row]} ${h.currency} ${h.value}`))
  ).toEqual(
    new Set(trades.map((t) => `${t.closed} ${t.currency} ${t.net_pnl}`))
  )
  expect(filtered(happenings, "stops")).toHaveLength(
    trades.filter((t) => t.exit_reason === "stop").length
  )
})

it("says that a position limit holds for new orders only", () => {
  const book = books.final
  const over = usesOn(book, book.dates.indexOf("2026-09-21"))
  expect(over[1].used).toBeGreaterThan(over[1].limit)
  expect(limitNote(over)).toMatch(/^Net dollar: over the line.*new orders/)
  const loss = usesOn(book, book.dates.indexOf("2025-04-04"))
  expect(limitNote(loss)).toMatch(/No new position may open/)
})

it("cuts a long detail and writes a real minus sign", () => {
  expect(shortDetail("-0.6% a year. Likely range -2.0% to +0.9%.")).toBe(
    "−0.6% a year. Likely range −2.0% to +0.9%."
  )
  expect(
    shortDetail(`No order broke a limit. ${"More words ".repeat(9)}`)
  ).toBe("No order broke a limit.")
})

// The clock.

function clockWithFrames(speed: 5 | 20 | 60, row: number) {
  const frames: FrameRequestCallback[] = []
  vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) =>
    frames.push(f)
  )
  vi.stubGlobal("cancelAnimationFrame", () => (frames.length = 0))
  const written: string[] = []
  const clock = new Clock(books.final.dates, row, null, (d) => written.push(d))
  clock.setSpeed(speed)
  let time = 0
  const run = (seconds: number) => {
    for (let i = 0; i < seconds * 50; i++) frames.shift()?.((time += 20))
  }
  return { clock, run, written }
}

it("plays at its speed, and stops by itself on the last day", () => {
  const { last } = books.final
  const { clock, run, written } = clockWithFrames(20, last - 50)
  expect(clock.get().playing).toBe(false)
  clock.play()
  run(1.02)
  expect(clock.get()).toEqual({ row: last - 30, playing: true })
  run(3)
  expect(clock.get()).toEqual({ row: last, playing: false })
  expect(written.at(-1)).toBe(books.final.dates[last])
  clock.play()
  expect(clock.get()).toEqual({ row: 0, playing: true })
  clock.dispose()
})

it("does not write the address on every played day", () => {
  vi.useFakeTimers()
  const { clock, run, written } = clockWithFrames(60, 0)
  clock.play()
  for (let i = 0; i < 5; i++) {
    run(1)
    vi.advanceTimersByTime(1000)
  }
  expect(clock.get().row).toBeGreaterThan(250)
  expect(written.length).toBeLessThanOrEqual(5)
  clock.dispose()
})

// The screen.

it("opens on the day with most positions, and does not play", async () => {
  const page = await open()
  const { dates, open: held } = books.final
  const counts = dates.map((_, i) => held.filter((n) => n[i] >= 0).length)
  const { openOn } = books.final
  expect(counts[openOn]).toBe(Math.max(...counts))
  expect(slider()).toContain(date(dates[openOn]))
  expect(page.textContent).toContain(`${counts[openOn]} open positions`)
  expect(screen.getByRole("button", { name: "Play" })).toBeTruthy()
  expect(day()).toBeNull()
})

it.each([
  ["day=rubbish", books.final.dates[books.final.openOn]],
  ["day=1999-01-01", "2017-01-02"],
  ["day=2040-01-01", "2026-12-24"],
  ["day=2020-03-22", "2020-03-20"], // a Sunday
  ["day=2020-03-18&speed=9&event=x&pick=XXX", "2020-03-18"],
])("survives the address %s", async (query, expected) => {
  await open(`period=final&${query}`)
  expect(slider()).toContain(date(expected))
})

it("shows nothing from after the chosen day", async () => {
  await open("period=final&day=2020-03-18")
  const shown = log()
    .getAllByRole("button")
    .map((b) => b.getAttribute("aria-label")!.split(". ")[0])
  const known = books.final.happenings.filter(
    (h) => books.final.dates[h.row] <= "2020-03-18"
  )
  expect(shown[0]).toBe(date(books.final.dates[known.at(-1)!.row]))
  for (const text of shown)
    expect(Date.parse(text)).toBeLessThanOrEqual(Date.parse("18 Mar 2020"))
  // Both charts are cut at the day.
  const at = (books.final.dates.indexOf("2020-03-18") / books.final.last) * 100
  const cuts = screen
    .getAllByTestId("uncovered")
    .map((box) => Number(/-4px ([\d.]+)%/.exec(box.style.clipPath)?.[1]))
  expect(cuts).toHaveLength(2)
  for (const cut of cuts) expect(cut).toBeCloseTo(100 - at, 3)
  const year = screen.getByRole("list", { name: "The months of 2020" })
  expect(within(year).getAllByText("–")).toHaveLength(9)
})

it("moves by a day, by an event and from the log, and writes the address", async () => {
  await open("period=final&day=2020-03-18")
  vi.useFakeTimers()
  press("Next day")
  act(() => vi.advanceTimersByTime(300))
  expect(day()).toBe("2020-03-19")
  press("Previous day")
  press("Previous day")
  act(() => vi.advanceTimersByTime(300))
  expect(day()).toBe("2020-03-17")

  fireEvent.change(screen.getByLabelText("Jump to an event"), {
    target: { value: "stops" },
  })
  const stops = filtered(books.final.happenings, "stops")
  const next = stops[upTo(stops, books.final.dates.indexOf("2020-03-17"))]
  press("Next event")
  act(() => vi.advanceTimersByTime(300))
  expect(day()).toBe(books.final.dates[next.row])

  fireEvent.click(log().getAllByRole("button").at(-1)!)
  act(() => vi.advanceTimersByTime(300))
  expect(day()).toBe(books.final.dates[stops[0].row])
})

it("follows the address when another hand changes it", async () => {
  await open("period=final&day=2020-03-18")
  act(() => {
    window.history.replaceState(
      null,
      "",
      "#/overview?period=final&day=2021-06-01"
    )
    window.dispatchEvent(new Event("hashchange"))
  })
  expect(slider()).toContain("1 Jun 2021")
})

it("reads the year file only when a currency is pressed", async () => {
  await open("period=development&day=2008-10-08")
  expect(asked.filter((path) => path.includes("days/"))).toEqual([])
  const days = await saved<Record<string, Day>>("development/days/2008.json")
  const aud = days["2008-10-08"].currencies.find((d) => d.currency === "AUD")!
  press(/^Australian dollar: read/)
  await screen.findByText(aud.flip, { exact: false })
  expect(asked.filter((path) => path.includes("days/"))).toEqual([
    "development/days/2008.json",
  ])
  expect(document.getElementById("reason")!.textContent).toContain(
    aud.sentence.split(". ")[1]
  )
  press(/^Australian dollar: read/)
  expect(screen.queryByText(aud.flip, { exact: false })).toBeNull()
})

it("says on the last day that nothing waits", async () => {
  const page = await open("period=final&day=2026-12-24&pick=EUR")
  expect(page.textContent).toContain("so no order waits")
  expect(page.textContent).toContain("The test ended on this day")
})

it("shows a gain, a size and the way to the stop from the file", async () => {
  await open()
  const book = books.final
  const j = book.currencies.indexOf("EUR")
  const line = lineOn(book, j, book.openOn)
  const row = screen.getByRole("button", { name: /^Euro/ }).closest("tr")!
  expect(row.textContent).toContain(signedMoney(line.gain))
  expect(row.textContent).toContain(percent(line.stop))
})

it("sets the whole test apart, with a finding and a link for each part of the Lab", async () => {
  await open()
  const part = screen
    .getByRole("heading", { name: "Everything we checked" })
    .closest("section")!
  expect(part.textContent).toContain("does not follow the chosen day")
  await within(part).findByText(/checks are met/)
  await within(part).findByText(/^The best of 68 rules/)
  expect(within(part).queryByText(/could not be loaded/)).toBeNull()
  const summary = await saved<Summary>("final/summary.json")
  for (const c of summary.claims) await within(part).findByText(c.claim)
  const links = within(part)
    .getAllByRole("link")
    .map((a) => a.getAttribute("href"))
  for (const id of ["textbook", "selling", "calendar", "desk", "news", "ready"])
    expect(links).toContain(`#${id}`)
  for (const view of ["trades", "builder", "shock", "mix"])
    expect(links).toContain(`#/${view}?period=final`)
  expect(links).toContain("../exchange/")
})

it("keeps the desk when the comparisons cannot be read", async () => {
  vi.stubGlobal("fetch", async (url: string) => {
    const path = url.split("data/")[1]
    return path.includes("equity")
      ? new Response("", { status: 500 })
      : new Response(await raw(path))
  })
  window.history.replaceState(null, "", "#/overview?period=final")
  render(<Page />)
  await screen.findByRole("button", { name: "Next day" })
  expect(await screen.findByText(/answered with error 500/)).toBeTruthy()
  expect(screen.getByRole("button", { name: /^Euro/ })).toBeTruthy()
})

it("draws a weekly line that never leans towards a hidden day", () => {
  expect(holdUntilNext([0, 5, 10], [1, 3, 2])).toEqual([
    [0, 5, 5, 10, 10],
    [1, 1, 3, 3, 2],
  ])
})
