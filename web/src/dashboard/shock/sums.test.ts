import { expect, it } from "vitest"
import crashesFinal from "../../../public/data/final/crashes.json?raw"
import crashesPractice from "../../../public/data/development/crashes.json?raw"
import dollarFinal from "../../../public/data/final/dollar.json?raw"
import dollarPractice from "../../../public/data/development/dollar.json?raw"
import practiceHalf from "../../../public/data/lab/shock/development.json?raw"
import finalHalf from "../../../public/data/lab/shock/final.json?raw"
import { joined } from "../joined"
import type { Crashes, Dollar, Period } from "@/lib/types"
import { isShock, type LimitName, type ShockFile } from "./data"
import { movesFor, readSettings, setOne, typedPercent } from "./settings"
import {
  after,
  againstUs,
  daysThisLarge,
  dollarNeeded,
  everyDay,
  smallestAt,
  stretches,
  unpack,
} from "./sums"

const text = joined(practiceHalf, finalHalf)

const file: ShockFile = JSON.parse(text)
const days = {
  development: unpack(file, "development"),
  final: unpack(file, "final"),
}
const PERIODS: Period[] = ["development", "final"]
const none = file.currencies.map(() => 0)

it("accepts the published file and refuses one with a list cut short", () => {
  expect(isShock(file)).toBe(true)
  const broken = structuredClone(file)
  broken.periods.final.held.weight.pop()
  expect(isShock(broken)).toBe(false)
})

it.each(PERIODS)("agrees with the frozen rules in every check, %s", (p) => {
  for (const check of file.periods[p].checks) {
    const steps = after(
      days[p][check.day],
      check.first,
      check.second,
      file.limits
    )
    steps.forEach((step, k) => {
      const expected = check.steps[k]
      expect(Math.abs(step.balance - expected.balance)).toBeLessThan(3)
      expect(step.past.flatMap((yes, j) => (yes ? [j] : []))).toEqual(
        expected.past
      )
      expect(step.order).toEqual(expected.order)
      const reached = (Object.keys(step.reached) as LimitName[]).filter(
        (name) => step.reached[name]
      )
      expect(reached).toEqual(expected.reached)
    })
  }
})

it.each([
  ["development", crashesPractice],
  ["final", crashesFinal],
] as [Period, string][])(
  "costs the same as the published crashes, %s",
  (p, raw) => {
    for (const event of (JSON.parse(raw) as Crashes).events) {
      const moves = file.currencies.map((c) => event.moves[c])
      const costs = everyDay(days[p], () => moves)
      const others = costs.map((c, i) =>
        days[p][i].date === event.start ? 0 : c
      )
      const worst = smallestAt(others)
      expect(days[p][worst].date).toBe(event.on.worst_date)
      expect(others[worst]).toBeCloseTo(event.on.worst, 5)
      const [first] = after(days[p][worst], moves, none, file.limits)
      expect(first.total / days[p][worst].balance).toBeCloseTo(
        event.on.worst,
        5
      )
    }
  }
)

it.each([
  ["development", dollarPractice],
  ["final", dollarFinal],
] as [Period, string][])(
  "costs the published amount when every jump comes at once, %s",
  (p, raw) => {
    const facts: Dollar = JSON.parse(raw)
    const day = days[p][file.periods[p].picks.jumps]
    expect(day.date).toBe(facts.all_jump_date)
    const jumps = againstUs(file.gaps)
    const costs = everyDay(days[p], (d) => jumps(d.weight))
    expect(costs[smallestAt(costs)]).toBeCloseTo(-facts.all_jump_loss, 5)
    const [first] = after(day, jumps, none, file.limits)
    expect(first.total / day.balance).toBeCloseTo(-facts.all_jump_loss, 5)
  }
)

it("finds the exact move of the dollar that reaches each limit", () => {
  let checked = 0
  for (const day of days.final.filter((_, i) => i % 97 === 0))
    for (const name of ["halve", "flat", "retire"] as const) {
      const needed = dollarNeeded(day, file.limits[name])
      if (needed.kind !== "move" || needed.dollar < -5) continue
      const at = (dollar: number) =>
        after(
          day,
          none.map(() => -dollar),
          none,
          file.limits
        )[0].reached[name]
      expect(at(needed.dollar * 1.0001)).toBe(true)
      expect(at(needed.dollar * 0.9999)).toBe(false)
      checked++
    }
  expect(checked).toBeGreaterThan(10)
})

it("says why no move of the dollar reaches a limit", () => {
  const day = { ...days.final[0], balance: 1e6, peak: 1e6 }
  const holding = (weight: number) => ({
    ...day,
    weight: [weight, ...none.slice(1)],
  })
  expect(dollarNeeded(holding(0), 0.06).kind).toBe("cancels")
  expect(dollarNeeded(holding(0.05), 0.06).kind).toBe("below-zero")
  expect(dollarNeeded(holding(-0.05), 0.06)).toEqual({
    kind: "move",
    dollar: expect.closeTo(-1.2, 10),
  })
  expect(dollarNeeded({ ...holding(0.5), balance: 9e5 }, 0.06).kind).toBe(
    "reached"
  )
})

it("counts the days with a move this large", () => {
  const { history, shocks } = file
  for (const shock of shocks.filter((s) => s.fixings === 1)) {
    if (shock.currency === "USD") continue
    const move = shock.moves[file.currencies.indexOf(shock.currency)]
    expect(daysThisLarge(history, shock.currency, move)).toBe(1)
    expect(daysThisLarge(history, shock.currency, -2 * move)).toBe(0)
  }
  expect(daysThisLarge(history, "EUR", 0)).toBe(history.days)
})

it("keeps the worst day of every stretch", () => {
  const found = stretches([0, -2, 1, 3, -5, 0, 1], 3)
  expect(found).toEqual([
    { day: 1, low: -2, high: 1 },
    { day: 4, low: -5, high: 3 },
    { day: 6, low: 0, high: 1 },
  ])
})

it("survives any address and reads back what it writes", () => {
  const read = (query: string) =>
    readSettings(new URLSearchParams(query), file, "final", days.final)
  const first = read("")
  expect(first.day).toBe(file.periods.final.picks.dollars)
  for (const bad of ["day=soon&shock=big&usd=lots&EUR=", "day=2024-99-99"])
    expect(read(bad)).toEqual({ ...first, day: read(bad).day })
  expect(read("usd=900").base).toEqual({ kind: "dollar", move: 0.5 })
  expect(read("day=1990-01-01").day).toBe(0)

  const change = setOne(first, "EUR", -5)
  const query = new URLSearchParams(
    Object.entries(change).filter((e): e is [string, string] => e[1] !== null)
  )
  const moves = movesFor(read(query.toString()), file)(none)
  const before = movesFor(first, file)(none)
  expect(moves).toEqual([-0.05, ...before.slice(1)])
})

it("reads a typed percent", () => {
  expect(typedPercent("−3.5%")).toBe(-3.5)
  expect(typedPercent("+ 2")).toBe(2)
  expect(typedPercent("80")).toBe(50)
  expect(typedPercent("-")).toBeNull()
  expect(typedPercent("1e5")).toBeNull()
})

it("does not promise a pause for a month that is over", () => {
  // 28 April 2005 is the first fixing after this day, and 29 April the last of its month.
  const day = days.development.find((d) => d.date === "2005-04-27")!
  const [first, second] = after(day, none, none, file.limits)
  expect([first.monthOver, second.monthOver]).toEqual([false, true])
})
