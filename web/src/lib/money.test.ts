import { describe, expect, it } from "vitest"
import { signedMoney } from "./format"
import { barRange, biggestStorms, bridgeSteps } from "./money"

const storm = (from: string, gain: number) => ({
  from,
  to: from,
  days: 1,
  gain,
})

describe("money bridge", () => {
  it("starts each step where the last one ended, and ends at the net result", () => {
    const steps = bridgeSteps({
      price: -40,
      interest: 30,
      costs: -20,
      markup: -5,
      net: -35,
    })
    expect(steps.map((s) => [s.from, s.to])).toEqual([
      [0, -40],
      [-40, -10],
      [-10, -30],
      [-30, -35],
      [0, -35],
    ])
    expect(barRange(steps)).toEqual({ low: -40, high: 0 })
  })

  it("keeps zero on the scale for a gain, and a usable scale for nothing", () => {
    expect(barRange([{ from: 20, to: 50 }])).toEqual({ low: 0, high: 50 })
    expect(barRange([{ from: 0, to: 0 }])).toEqual({ low: 0, high: 1 })
    expect(barRange([])).toEqual({ low: 0, high: 1 })
  })

  it("puts the sign before the dollar and gives zero none", () => {
    expect([1500, -1500, -0.2, -0, null].map((x) => signedMoney(x))).toEqual([
      "+$1,500",
      "−$1,500",
      "$0",
      "$0",
      "not available",
    ])
  })
})

describe("storms", () => {
  it("shows the biggest in date order and adds up the rest", () => {
    const list = [
      storm("2008-01-01", 1),
      storm("2009-01-01", 90),
      storm("2010-01-01", -4),
      storm("2011-01-01", -50),
    ]
    const { shown, others, othersGain } = biggestStorms(list, 2)
    expect(shown.map((s) => s.from)).toEqual(["2009-01-01", "2011-01-01"])
    expect([others, othersGain]).toEqual([2, -3])
    expect(biggestStorms([])).toEqual({ shown: [], others: 0, othersGain: 0 })
  })
})
