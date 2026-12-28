import { readFileSync } from "node:fs"
import {
  cleanup,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import { changedAnswers, dayTotals } from "@/lib/day"
import { tradesCsv } from "@/lib/trades"
import type { DayDecision, Index } from "@/lib/types"
import { readDay, useDayLink } from "@/lib/use-day-link"
import { OneDay } from "./day"

const index: Index = JSON.parse(readFileSync("public/data/index.json", "utf8"))
const yen = "#day=2020-02-19-JPY&period=final"

function Book() {
  const { period, choice, choose, setPeriod } = useDayLink(index)
  return (
    <>
      <button onClick={() => setPeriod("development")}>Practice</button>
      <OneDay
        period={period}
        choice={choice}
        choose={choose}
        onFollow={() => {}}
      />
    </>
  )
}

beforeEach(() => {
  forgetAll()
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async (path: string) =>
        new Response(
          readFileSync("public/" + path.slice(path.indexOf("data/")), "utf8")
        )
    )
  )
  history.replaceState(null, "", yen)
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  history.replaceState(null, "", "/")
})

it("adds only the planned positions and compares answers by currency", () => {
  const rows = [
    {
      currency: "JPY",
      action: "BUY",
      weight: 0.1,
      planned_loss: 0.003,
      stress_loss: 0.01,
    },
    {
      currency: "EUR",
      action: "SELL",
      weight: -0.2,
      planned_loss: 0.005,
      stress_loss: 0.02,
    },
    {
      currency: "CAD",
      action: "STAY OUT",
      weight: 0,
      planned_loss: 0,
      stress_loss: 0,
    },
  ] as DayDecision[]
  expect(dayTotals(rows)).toEqual({ planned: 0.008, jump: 0.03 })
  expect(
    changedAnswers(rows, [rows[1], { ...rows[0], action: "SELL" }, rows[2]])
  ).toEqual(["JPY"])
})

it("reads a shared day, selects a row by keyboard, and goes back across periods", async () => {
  const user = userEvent.setup()
  render(<Book />)
  await screen.findByText("SELL the yen.")
  expect(screen.getByText("1.29%")).toBeTruthy()
  expect(screen.getByText("5.49%")).toBeTruthy()
  expect(screen.getByText(/Answers changed since .*JPY/)).toBeTruthy()
  expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(10)
  expect(
    vi
      .mocked(fetch)
      .mock.calls.filter(([url]) => String(url).includes("/days/"))
  ).toHaveLength(1)
  screen.getByRole("button", { name: "Euro, SELL" }).focus()
  await user.keyboard("{Enter}")
  expect(location.hash).toContain("2020-02-19-EUR")
  // This SELL was held at -1. Trying the same votes as a new trade should stay out.
  expect(
    screen.getByText(/Net vote −1. For a new trade, STAY OUT/)
  ).toBeTruthy()
  await user.click(screen.getByText("Practice"))
  await screen.findByText(/Pick a past day in practice/)
  await waitFor(() =>
    expect(location.hash).toMatch(/^#day=.+&period=development$/)
  )
  history.back()
  await screen.findByText("SELL the euro.")
  history.back()
  await screen.findByText("SELL the yen.")
  expect(location.hash).toBe(yen)
  expect(readDay("#trade", index)).toBeUndefined()
  expect(readDay("#day=2020-02-19-XXX&period=final", index)).toBeUndefined()
})

it("looks across a year boundary, shows refusals, and keeps plain section links", async () => {
  history.replaceState(null, "", "#day=2020-01-02-EUR&period=final")
  render(<Book />)
  await screen.findByText(/since 31 Dec 2019/)
  location.hash = "#day=2026-03-25-CAD&period=final"
  await screen.findByText("CAD refused.")
  location.hash = "#trade"
  await waitFor(() => expect(location.hash).toEqual("#trade"))
  expect(screen.getByText("2026-03-25-CAD")).toBeTruthy()
})

it("keeps saved votes, risk and the decision separate from the trial", async () => {
  const user = userEvent.setup()
  render(<Book />)
  await screen.findByText("SELL the yen.")
  const group = (name: string) =>
    within(screen.getByRole("group", { name: name + " vote" }))
  await user.click(group("Storm").getByText("Buy"))
  expect(
    screen.getByText(/Your net vote −1. For a new trade, STAY OUT/)
  ).toBeTruthy()
  await user.click(group("Carry").getByText("No view"))
  expect(group("Storm").queryByText("Buy")).toBeNull()
  expect(group("Storm").getByRole("button").getAttribute("aria-pressed")).toBe(
    "true"
  )
  await user.click(group("Carry").getByText("Buy"))
  await user.click(group("Trend").getByText("Buy"))
  expect(
    screen.getByText(/Your net vote \+2. For a new trade, BUY/)
  ).toBeTruthy()
  expect(screen.getByText("SELL the yen.")).toBeTruthy()
  expect(within(screen.getByRole("article")).getByText("0.40%")).toBeTruthy()
  await user.click(screen.getByText("Put them back"))
  expect(screen.getByText(/Net vote −2. For a new trade, SELL/)).toBeTruthy()
})

it("still requires a written reason for overruling the recorded decision", async () => {
  const user = userEvent.setup()
  render(<Book />)
  await user.click(await screen.findByText("Overrule this decision"))
  await user.click(screen.getByRole("button", { name: "BUY" }))
  await user.click(screen.getByText("Overrule this decision"))
  expect(screen.getByText(/Write a reason/)).toBeTruthy()
  await user.type(
    screen.getByLabelText("Why?"),
    "I read the report differently."
  )
  await user.click(screen.getByText("Overrule this decision"))
  expect(screen.getByText("You say BUY")).toBeTruthy()
  expect(screen.getByText("I read the report differently.")).toBeTruthy()
  expect(screen.getByText(/The system still says SELL/)).toBeTruthy()
  expect(location.hash).toBe(yen)
})

it("shows the closing rules and the last saved decision in each period", async () => {
  const user = userEvent.setup()
  render(<Book />)
  await user.click(
    await screen.findByRole("button", { name: "The last day in the test" })
  )
  expect(await screen.findByText("2026-12-23-JPY")).toBeTruthy()
  expect(screen.getByText("Past data only. Not advice.")).toBeTruthy()
  expect(
    screen.getByText(/net vote reaches 0.*5 normal daily moves/)
  ).toBeTruthy()
  expect(
    screen.getByRole("button", { name: "Day after" }).hasAttribute("disabled")
  ).toBe(true)
  await user.click(screen.getByText("Practice"))
  await user.click(
    await screen.findByRole("button", { name: "The last day in practice" })
  )
  expect(await screen.findByText("2016-12-29-GBP")).toBeTruthy()
})

it("copies the saved record and fetches entry reasons only for a download", async () => {
  const user = userEvent.setup()
  render(<Book />)
  await user.click(await screen.findByText("Copy link"))
  expect(await navigator.clipboard.readText()).toBe(location.href)
  const download = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {})
  const asked = () => vi.mocked(fetch).mock.calls.map(([url]) => String(url))
  expect(asked().some((url) => url.includes("entries.json"))).toBe(false)
  await user.click(screen.getByRole("button", { name: /Download the trades/ }))
  await waitFor(() => expect(download).toHaveBeenCalledOnce())
  expect(asked().filter((url) => url.includes("/days/"))).toHaveLength(1)
  const link = download.mock.contexts[0] as HTMLAnchorElement
  expect(link.download).toBe("trades-final-test.csv")
  const csv = decodeURIComponent(link.href.split(",")[1])
  expect(csv.trim().split("\r\n")).toHaveLength(383)
  expect(csv).toContain(
    "net_profit_usd,return_fraction_of_balance,planned_loss_fraction_of_balance,calendar_days"
  )
  expect(csv).toContain(
    "trend_vote,carry_vote,value_vote,storm_vote,crowd_vote,net_votes,entry_reason"
  )
  expect(csv).toContain(
    '2017-01-06,1,0,1,0,0,2,"BUY the Canadian dollar. Two factors say buy, three have no view.'
  )
})

it("quotes commas and quotation marks in both reasons", () => {
  expect(
    tradesCsv(
      [
        {
          currency: "CAD",
          side: "BUY",
          opened: "2020-02-02",
          closed: "2020-02-04",
          net_pnl: 10,
          return_on_equity: 0.01,
          planned_loss: 0.002,
          days: 2,
          exit_reason: 'one, "two"',
        },
      ],
      {
        label: "Looked at after the result.",
        by_trade: {
          "2020-02-02-CAD": {
            decided: "2020-01-31",
            votes: [1, 0, 0, 0, 1],
            net_votes: 2,
            sentence:
              'BUY the Canadian dollar. Two say "buy", three have no view.',
          },
        },
      }
    )
  ).toContain(
    '10,0.01,0.002,2,"one, ""two""",2020-01-31,1,0,0,0,1,2,"BUY the Canadian dollar. Two say ""buy"", three have no view."'
  )
})
