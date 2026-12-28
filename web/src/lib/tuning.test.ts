import { expect, it } from "vitest"
import type { Knob, Tuning } from "./types"
import {
  best,
  carriedOver,
  groups,
  knobLabel,
  madeOrLost,
  nextTo,
  ordinal,
  place,
  positions,
  turn,
} from "./tuning"

const knobs: Knob[] = [
  { setting: "decision.enter_votes", values: [1, 2, 3] },
  { setting: "carry.min_gap_pct", values: [0.25, 0.5] },
]

it("counts mixes with the last knob fastest", () => {
  // (0,0) (0,1) (1,0) (1,1) (2,0) (2,1)
  expect(positions(knobs, 3)).toEqual([1, 1])
  expect(turn(knobs, 3, 0, 2)).toBe(5)
  expect(turn(knobs, 3, 1, 0)).toBe(2)
})

it("finds the mixes one step away", () => {
  expect(nextTo(knobs, 3).sort()).toEqual([1, 2, 5])
  expect(nextTo(knobs, 0).sort()).toEqual([1, 2])
})

it("ranks from the best, and equal results share a place", () => {
  const values = [0.1, 0.3, 0.1, -0.2]
  expect(best(values)).toBe(1)
  expect(values.map((_, i) => place(values, i))).toEqual([2, 1, 2, 4])
})

it("names places and results in words", () => {
  expect([1, 2, 3, 11, 12, 13, 21, 112, 475, 696].map(ordinal)).toEqual(
    "1st 2nd 3rd 11th 12th 13th 21st 112th 475th 696th".split(" ")
  )
  expect(madeOrLost(0.15639)).toBe("made 15.6%")
  expect(madeOrLost(-0.14513)).toBe("lost 14.5%")
  expect(madeOrLost(-0.0001)).toBe("ended level")
})

it("names each choice in plain words", () => {
  expect(knobLabel("trend.lookbacks", [21, 63, 252])).toBe("12 months")
  expect(knobLabel("value.min_gap", 0.025)).toBe("2.5%")
  expect(knobLabel("crowd.extreme_pct", 0.95)).toBe("Top 5%")
  expect(knobLabel("decision.enter_votes", 1)).toBe("1 vote")
})

it("compares practice winners with the others", () => {
  const t = {
    development: { returns: [0.2, 0.1, 0, -0.1] },
    final: { returns: [-0.1, 0.1, 0.1, 0.3] },
  } as Tuning
  expect(carriedOver(t)).toEqual({
    winners: { mixes: 2, made: 1 },
    others: { mixes: 2, made: 2 },
  })
  const [top, bottom] = groups(t, 2)
  expect(top).toEqual({
    mixes: 2,
    practice: expect.closeTo(0.15),
    final: 0,
    made: 1,
  })
  expect(bottom).toMatchObject({ mixes: 2, made: 2 })
})
