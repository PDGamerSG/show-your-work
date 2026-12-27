import { describe, expect, it } from "vitest"
import {
  gateText,
  nearestFixing,
  outcome,
  sizeText,
  splitSentence,
  storyOn,
} from "./day"
import {
  calendar,
  lossNote,
  otherResult,
  monthMark,
  niceTicks,
  plainResult,
  versusSimple,
  yearTicks,
} from "./results"
import type { DayDecision, Story, Summary } from "./types"

const summary = (change: Partial<Summary>) =>
  ({
    start: "2005-01-03",
    end: "2016-12-30",
    trades: 410,
    total_return: 0.034,
    yearly_return: 0.003,
    mean_daily_low: -0.0001,
    mean_daily_high: 0.0001,
    worst_loss_against_plan: 2.4,
    worst_trade_loss: 0.012,
    planned_trade_loss: 0.005,
    ...change,
  }) as Summary

describe("plain result", () => {
  it("says a gain, a loss, a zero and no trades plainly", () => {
    expect(plainResult(summary({})).headline).toBe(
      "It made 3.4% in 12 years, after costs."
    )
    expect(plainResult(summary({ total_return: -0.027 })).headline).toBe(
      "It lost 2.7% in 12 years, after costs."
    )
    expect(plainResult(summary({ total_return: -0.00001 })).headline).toBe(
      "It ended where it started after 12 years."
    )
    expect(plainResult(summary({ trades: 0, total_return: 0 })).headline).toBe(
      "It never traded."
    )
    expect(plainResult(summary({ total_return: null })).headline).toBe(
      "There is no result."
    )
  })

  it("says the other period's result, good or bad", () => {
    expect(otherResult(summary({ total_return: -0.073 }))).toBe(
      "it lost 7.3% after costs."
    )
    expect(otherResult(summary({ total_return: 0.124 }))).toBe(
      "it made 12.4% after costs."
    )
  })

  it("warns when the range includes zero", () => {
    expect(plainResult(summary({})).detail).toContain(
      "luck alone could explain"
    )
    expect(
      plainResult(summary({ mean_daily_low: 0.00001 })).detail
    ).not.toContain("luck")
  })

  it("never calls a loss a gain above cash", () => {
    expect(
      plainResult(summary({ total_return: -0.027, yearly_return: -0.003 }))
        .detail
    ).toContain("0.3% a year less than cash")
  })

  it("names the simple choices that did better", () => {
    const e = {
      dates: [],
      drawdown: [],
      system: [100, 103],
      hold_all: [100, 110],
      carry_only: [100, 101],
      trend_only: [100, 104],
    }
    expect(versusSimple(e)).toBe(
      "Ended higher than the system: hold all nine and trend only."
    )
    expect(versusSimple({ ...e, system: [100, 200] })).toBe(
      "None of the three simple choices ended higher."
    )
  })

  it("compares the worst loss with the plan", () => {
    expect(lossNote(summary({}))).toContain(
      "2.4 times what that trade had planned"
    )
    expect(lossNote(summary({ worst_loss_against_plan: null }))).toContain(
      "no closed trade"
    )
  })
})

describe("calendar", () => {
  it("puts months in their place and marks them", () => {
    const march = { month: "2005-03", return: -0.01, hit: false }
    const [row] = calendar([march])
    expect(row.months).toHaveLength(12)
    expect(row.months[2]).toBe(march)
    expect(monthMark(march)).toBe("lost")
    expect(monthMark(undefined)).toBe("none")
    expect(monthMark({ month: "2005-04", return: 0.001, hit: false })).toBe(
      "short"
    )
  })

  it("uses round numbers on an axis that covers the data", () => {
    expect(niceTicks([853_000, 1_121_000])).toEqual([
      800_000, 900_000, 1_000_000, 1_100_000, 1_200_000,
    ])
    expect(niceTicks([-0.135, 0])).toEqual([-0.15, -0.1, -0.05, 0])
    expect(niceTicks([])).toEqual([0, 1])
    const flat = niceTicks([1_000_000, 1_000_000])
    expect(flat[0]).toBeLessThanOrEqual(1_000_000)
    expect(flat.at(-1)).toBeGreaterThan(1_000_000)
  })

  it("keeps the axis quiet", () => {
    const dates = Array.from({ length: 12 }, (_, i) => `${2005 + i}-01-07`)
    expect(yearTicks(dates)).toEqual([
      "2005-01-07",
      "2007-01-07",
      "2009-01-07",
      "2011-01-07",
      "2013-01-07",
      "2015-01-07",
    ])
  })
})

describe("one day", () => {
  it("falls back to the last fixing before a day without one", () => {
    const dates = ["2015-01-15", "2015-01-16", "2015-01-19"]
    expect(nearestFixing(dates, "2015-01-18")).toBe("2015-01-16")
    expect(nearestFixing(dates, "2015-01-19")).toBe("2015-01-19")
    expect(nearestFixing(dates, "2000-01-01")).toBe("2015-01-15")
    expect(nearestFixing([], "2015-01-18")).toBeNull()
  })

  it("does not say there was no position while one is closing", () => {
    const closing = {
      currency: "GBP",
      action: "STAY OUT",
      order: "close",
      next_20: 0.02,
    } as DayDecision
    expect(outcome(closing).note).toContain("was closing its position")
    expect(outcome({ ...closing, order: "none" }).note).toContain("no position")
    expect(gateText("DRAWDOWN_PAUSE", "close")).toContain("Closing")
    expect(gateText("DRAWDOWN_PAUSE", "none")).toContain("Refused")
  })

  it("names what set the size", () => {
    const cut = { gate: "CUT_TO_FIT", size_limit: "planned loss" }
    expect(sizeText(cut as DayDecision)).not.toContain("planned loss")
    expect(sizeText({ ...cut, gate: "OK" } as DayDecision)).toContain(
      "set by the planned loss"
    )
  })

  it("finds the trade from its decision until the day before it closed", () => {
    const story = {
      currency: "GBP",
      decided: "2016-06-20",
      closed: "2016-06-27",
    } as Story
    expect(storyOn([story], "2016-06-20", "GBP")).toBe(story)
    expect(storyOn([story], "2016-06-24", "GBP")).toBe(story)
    expect(storyOn([story], "2016-06-27", "GBP")).toBeUndefined()
    expect(storyOn([story], "2016-06-20", "EUR")).toBeUndefined()
  })

  it("splits the answer from its reason without breaking on decimals", () => {
    expect(splitSentence("BUY the euro. It pays 1.50% more.")).toEqual({
      answer: "BUY the euro.",
      reason: "It pays 1.50% more.",
    })
    expect(splitSentence("STAY OUT")).toEqual({
      answer: "STAY OUT",
      reason: "",
    })
  })

  it("describes what happened without praising the decision", () => {
    const base = {
      currency: "JPY",
      action: "SELL",
      next_20: 0.031,
    } as DayDecision
    expect(outcome(base).headline).toBe("The Japanese yen rose.")
    expect(outcome(base).note).toContain("went against")
    expect(outcome({ ...base, next_20: null }).headline).toBe("Not known.")
  })
})
