import { expect, it } from "vitest"
import file from "../../public/data/your_trade.json?raw"
import finalTrades from "../../public/data/final/trades.json?raw"
import practiceTrades from "../../public/data/development/trades.json?raw"
import type { YourTrade } from "./types"
import {
  drawLine,
  endings,
  follow,
  lesson,
  openEndSentence,
  overPlan,
  shapePath,
  sizeRules,
  smallest,
  whySentence,
  type Plan,
  type Side,
} from "./your-trade"

const rules: YourTrade = JSON.parse(file)
const find = (code: string) => rules.currencies.find((c) => c.code === code)!
const euro = find("EUR")
const plan = (over: Partial<Plan> = {}): Plan => ({
  currency: euro,
  side: 1,
  move: 0.005,
  path: Array(20).fill(0),
  turn: null,
  ...over,
})
const REASONS = { stop: "stop", votes: "votes", end: "end of test" }

it("gets the same answer as the real engine on every saved trade", () => {
  expect(rules.checks.length).toBe(54)
  for (const c of rules.checks) {
    const o = follow(rules, plan({ ...c, currency: find(c.currency) }))
    expect(REASONS[o.ending]).toBe(c.reason)
    expect(o.closed).toBe(c.closed)
    expect(o.size).toBeCloseTo(c.size, 9)
    expect(o.planned_loss).toBeCloseTo(c.planned_loss, 4)
    expect(o.costs).toBeCloseTo(c.costs, 4)
    expect(o.net).toBeCloseTo(c.net, 4)
  }
})

it("takes the smallest of the three sizes", () => {
  const pick = (code: string, move: number) =>
    smallest(sizeRules(rules, find(code), move))
  // 0.5% / (5 x 0.5%) = 20%. A calmer price would allow 50%, so the 8% jump decides: 2% / 8%.
  expect(pick("EUR", 0.005).id).toBe("stop")
  expect(pick("EUR", 0.005).size).toBeCloseTo(0.2)
  expect(pick("EUR", 0.002).id).toBe("jump")
  expect(pick("EUR", 0.002).size).toBeCloseTo(0.25)
  expect(pick("CHF", 0.002).size).toBeCloseTo(0.02 / 0.17)
})

it("gets out one price after the stop line, worked out by hand", () => {
  const path = Array(20).fill(0)
  path[3] = -0.03 // day 4 is past the line at 2.5%
  path[4] = -0.04 // day 5 is where we get out
  const o = follow(rules, plan({ path }))
  expect([o.ending, o.noticed, o.closed]).toEqual(["stop", 4, 5])
  expect(o.planned_loss).toBeCloseTo(5000)
  // 200,000 x 4% = 8,000, and 0.02% on each order: 40 + 38.40.
  expect(o.net).toBeCloseTo(-8078.4)
})

it("shows a different ending or lesson for each ready-made path", () => {
  for (const { code } of rules.currencies)
    for (const side of [1, -1] as Side[])
      for (const move of Object.values(find(code).moves)) {
        const currency = find(code)
        const told = (["with", "against", "jump", "back"] as const).map((s) => {
          const p = plan({
            currency,
            side,
            move,
            path: shapePath(s, rules, currency, side, move),
          })
          const o = follow(rules, p)
          return { o, text: lesson(rules, p, o) }
        })
        const [good, bad, jump, back] = told
        expect(good.o.ending).toBe("end")
        expect(good.o.net).toBeGreaterThan(0)
        expect(bad.o.ending).toBe("stop")
        expect(jump.o.ending).toBe("stop")
        // A jump costs more than the stop planned, and about 2% of the balance at most.
        expect(-jump.o.net).toBeGreaterThan(jump.o.planned_loss)
        expect(-jump.o.net).toBeLessThan(
          rules.balance * rules.stress_loss * 1.06
        )
        expect(back.o.ending).toBe("stop")
        expect(back.text).toContain("came back without us")
      }
})

it("fills the days a fast hand skipped", () => {
  const drawn = drawLine(
    [0, 0, 0, 0, 0],
    { day: 4, change: 0.04 },
    { day: 2, change: 0 }
  )
  expect(drawn).toEqual([0, 0, 0.02, 0.04, 0])
})

it("adds up how the published trades ended", () => {
  const final = JSON.parse(finalTrades)
  expect(overPlan(final).count).toBe(9)
  expect(overPlan(final).worst).toBeCloseTo(1.9, 1)
  const rows = endings(final)
  expect(rows.map((r) => r.trades)).toEqual([368, 10, 4])
  // The published net result is $124,408.
  expect(rows.reduce((net, r) => net + r.net, 0)).toBeCloseTo(124408, 0)
  expect(openEndSentence(final)).toContain("43% of all the profit")
  // Practice lost money, so a share of its profit would mean nothing.
  expect(openEndSentence(JSON.parse(practiceTrades))).not.toContain("%")
})

it("only says what is true of the drawn price", () => {
  const told = (changes: Record<number, number>) => {
    const path = Array.from({ length: 20 }, (_, i) => changes[i + 1] ?? 0)
    const p = plan({ path })
    const o = follow(rules, p)
    return `${whySentence(o)} ${lesson(rules, p, o)}`
  }
  // Past the line for one day, then back in profit before we could act.
  expect(told({ 5: -0.06, 6: 0.01 })).toContain("turned back before we got out")
  expect(told({ 20: -0.09 })).toContain("get us out at the next price")
  expect(told({ 20: -0.09 })).not.toContain("Nothing told us")
  expect(told({ 20: -0.01 })).toContain("A loss alone is no reason")
})
