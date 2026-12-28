import { expect, it } from "vitest"
import { signedPercent } from "@/lib/format"
import text from "../../../public/data/lab/pack.json?raw"
import type { Trade } from "./book"
import { Desk } from "./desk"
import { isPack, type Pack } from "./pack"
import { complete, readSettings, toParams } from "./settings"

const pack = JSON.parse(text) as Pack
const desk = new Desk(pack)
const PERIODS = ["development", "final"] as const
const settingsOf = (check: Pack["checks"][number]) =>
  complete(pack.ours, check.settings)

/** The same sum as Python's zlib.crc32. */
function crc32(line: string) {
  let crc = ~0
  for (const byte of new TextEncoder().encode(line)) {
    crc ^= byte
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return ~crc >>> 0
}

const { dates } = desk.market
const lineOf = (trade: Trade) =>
  [
    pack.currencies[trade.j],
    trade.side,
    dates[trade.opened],
    dates[trade.closed],
    trade.reason,
    ...trade.halvings.map((t) => dates[t]),
  ].join(",")

it("reads the file", () => {
  expect(isPack(pack)).toBe(true)
  expect(pack.checks.length).toBeGreaterThanOrEqual(25)
  expect([dates[0], dates.at(-1)]).toEqual(["1999-01-04", "2026-12-24"])
})

it.each(pack.checks.map((check) => [check.name, check] as const))(
  "gives the trades and balances of the Python engine: %s",
  (_, check) => {
    for (const period of PERIODS) {
      const { run, facts } = desk.test(settingsOf(check), period)
      const python = check[period]
      expect(crc32(run.trades.map(lineOf).join("\n"))).toBe(python.trades_key)
      python.days.forEach((day, i) =>
        expect(Math.abs(run.equity[day] - python.balances[i])).toBeLessThan(
          0.01
        )
      )
      const average =
        run.equity.reduce((sum, x) => sum + x, 0) / run.equity.length
      expect(Math.abs(average - python.average_balance)).toBeLessThan(0.01)
      expect(Math.abs(facts.costs - python.costs)).toBeLessThan(0.01)
      expect(facts.totalReturn).toBeCloseTo(python.total_return, 7)
      expect(facts.largestFall).toBeCloseTo(python.largest_fall, 7)
      expect({
        trades: facts.trades,
        wins: facts.wins,
        months_hit: facts.monthsHit,
        half_size_days: facts.halfSizeDays,
        closed_days: facts.closedDays,
        reasons: facts.reasons,
      }).toEqual({
        trades: python.trades,
        wins: python.wins,
        months_hit: python.months_hit,
        half_size_days: python.half_size_days,
        closed_days: python.closed_days,
        reasons: python.reasons,
      })
    }
  }
)

it("reproduces the published result of our own system", () => {
  const [practice, final] = PERIODS.map((p) => desk.test(pack.ours, p).facts)
  expect([signedPercent(practice.totalReturn), practice.trades]).toEqual([
    "−7.3%",
    568,
  ])
  expect([signedPercent(final.totalReturn), final.trades]).toEqual([
    "+12.4%",
    382,
  ])
})

it("says when an account was stopped for good", () => {
  const stopped = pack.checks.find((c) => c.name === "Wide open average")!
  const { run, facts } = desk.test(settingsOf(stopped), "development")
  const at = dates.indexOf(facts.retired!) - run.first
  expect(run.factor[at - 1]).toBeGreaterThan(0)
  expect(run.factor.subarray(at).every((x) => x === 0)).toBe(true)
  expect(desk.test(pack.ours, "development").facts.retired).toBeNull()
})

it("gives every test system the same settings after a trip through an address", () => {
  for (const check of pack.checks) {
    const s = settingsOf(check)
    const kept = Object.entries(toParams(s, pack.ours)).filter(
      (e): e is [string, string] => e[1] !== null
    )
    const back = readSettings(
      new URLSearchParams(kept),
      pack.ours,
      pack.currencies
    )
    expect({ ...back, on: new Set(back.on) }).toEqual({
      ...s,
      on: new Set(s.on),
    })
  }
})

it("runs a period fast enough for a slider", () => {
  desk.test(pack.ours, "development")
  const start = performance.now()
  for (let n = 1; n <= 10; n++)
    desk.test({ ...pack.ours, carry: n / 4, crowd: 60 + n }, "development")
  expect((performance.now() - start) / 10).toBeLessThan(100)
})
