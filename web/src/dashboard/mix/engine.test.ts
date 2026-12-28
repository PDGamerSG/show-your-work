import { describe, expect, it } from "vitest"
// The published file, so these tests also hold the page to the Python numbers.
import file from "../../../public/data/lab/mix.json?raw"
import { isMix, PERIODS, type Balances, type Mix } from "./data"
import {
  bins,
  mixed,
  numbers,
  readChoice,
  lookOf,
  readParts,
  setPart,
  shownParts,
  splitOf,
  wholePercents,
  writeLock,
  writeParts,
} from "./engine"
import { fallFinding, returnFinding, splitFinding, stoppedLine } from "./words"

const mix: Mix = JSON.parse(file)
const small: Balances = {
  dates: ["2019-12-30", "2019-12-31", "2020-01-31", "2020-02-03"],
  week_ends: [0, 0, 1, 1],
  balance: [
    [1e6, 2e6, 4e6, 2e6],
    [1e6, 1e6, 1e6, 1e6],
  ],
}
const read = (text: string) => readChoice(mix, new URLSearchParams(text))

describe("mixing", () => {
  it("moves money at each month's end, or never", () => {
    expect(mixed(small, [0.5, 0.5], "monthly")).toEqual([1, 1.5, 2.25, 1.6875])
    expect(mixed(small, [0.5, 0.5], "never")).toEqual([1, 1.5, 2.5, 1.5])
  })

  it("starts a new split at the close of the year before", () => {
    const parts = { 2019: [1, 0], 2020: [0, 1] }
    expect(mixed(small, parts, "never")).toEqual([1, 2, 2, 2])
  })

  it("gives the Python numbers for every way in both periods", () => {
    for (const way of mix.ways)
      for (const p of PERIODS)
        for (const [split, saved] of [
          [way.parts, way.results],
          [way.yearly, way.yearly_results],
        ] as const) {
          if (!split || !saved) continue
          const b = mix.periods[p]
          const found = numbers(b, mixed(b, split, "monthly"))
          expect(found.total).toBeCloseTo(saved[p].total, 3)
          expect(found.swing).toBeCloseTo(saved[p].swing, 4)
          expect(found.fall).toBeCloseTo(saved[p].fall, 3)
          expect(found.worst_year[0]).toBe(saved[p].worst_year[0])
          expect(found.worst_year[1]).toBeCloseTo(saved[p].worst_year[1], 3)
        }
  })
})

describe("parts", () => {
  it("always add up to 100", () => {
    expect(wholePercents([1, 1, 1])).toEqual([34, 33, 33])
    for (let i = 0; i < 15; i++)
      for (const percent of [0, 1, 33, 99, 100, 250, -4]) {
        const next = setPart(
          mix.ways[1].parts.map((x) => x * 100),
          i,
          percent
        )
        expect(next.reduce((a, x) => a + x, 0)).toBe(100)
        expect(next[i]).toBe(Math.min(100, Math.max(0, percent)))
      }
  })

  it("lets the others share in proportion, or cash take the rest", () => {
    expect(setPart([50, 30, 20, 0], 0, 0)).toEqual([0, 60, 40, 0])
    expect(setPart([50, 30, 20, 0], 0, 60)).toEqual([60, 24, 16, 0])
    expect(setPart([100, 0, 0, 0], 0, 70)).toEqual([70, 0, 0, 30])
    expect(setPart([0, 0, 0, 100], 3, 70)).toEqual([30, 0, 0, 70])
  })

  it("read back from the address as they were written", () => {
    const parts = setPart(shownParts(read("way=calm")), 3, 40)
    expect(readParts(mix, writeParts(mix, parts))).toEqual(parts)
  })

  it("survive an address that makes no sense", () => {
    for (const bad of [
      "parts=ours.50",
      "parts=ours.50-ours.50",
      "parts=nobody.100",
      "parts=ours.-100",
      "parts=ours.1e2",
      "way=nonsense",
      "",
    ])
      expect(read(bad).way?.id).toBe("fitted")
    expect(read("way=equal&fit=yearly").yearly).toBe(false)
    const odd = read("way=best&fit=yearly&year=1900&reset=often")
    expect([odd.year, odd.reset]).toEqual(["2026", "monthly"])
    expect(shownParts(read("way=best&fit=yearly&year=2005"))[0]).toBeCloseTo(
      100 / 14,
      2
    )
    expect(splitOf(read("parts=ours.60-cash.40"))[0 as never]).toBe(0.6)
  })
})

it("knows whether a split was made before or after looking", () => {
  const look = (text: string) => lookOf(read(text))
  expect(look("way=best")).toBe("fixed")
  expect(look("parts=ours.100")).toBe("closed")
  expect(look("parts=ours.100&locked=nonsense")).toBe("closed")
  expect(look("parts=ours.100&locked=ours.100")).toBe("locked")
  expect(look("parts=ours.100&locked=cash.100")).toBe("changed")
  expect(look("parts=ours.100&locked=ours.100~never")).toBe("changed")
  const never = read("parts=ours.60-cash.40&reset=never")
  const params = new URLSearchParams("parts=ours.60-cash.40&reset=never")
  params.set("locked", writeLock(mix, never)!)
  expect(look(params.toString())).toBe("locked")
})

it("counts bars from the left edge", () => {
  expect(bins([-0.011, 0, 0.004, 0.012], 0.01)).toEqual([
    { from: -0.02, count: 1 },
    { from: -0.01, count: 0 },
    { from: 0, count: 2 },
    { from: 0.01, count: 1 },
  ])
})

it("refuses a file with a missing part", () => {
  expect(isMix(mix)).toBe(true)
  expect(isMix({ ...mix, links: undefined })).toBe(false)
  const ways = mix.ways.map((w) => ({ ...w, parts: w.parts.slice(1) }))
  expect(isMix({ ...mix, ways })).toBe(false)
})

describe("the findings", () => {
  it("say what the published numbers say", () => {
    const falls = fallFinding(mix)
    expect(falls.title).toContain("made the falls smaller")
    expect(falls.text[1]).toContain(
      "fell 13.8% on average. Equal parts of all of them fell 8.6%, and 12 of the 14"
    )
    expect(falls.text[2]).toContain("less than equal parts in the final test")
    const returns = returnFinding(mix)
    expect(returns.title).toBe("Mixing did not raise the return")
    expect(returns.text[1]).toContain("so it could be zero")
    expect(returns.text[2]).toContain("2.0 points a year less")
    expect(returns.text[2]).toContain("all below zero")
    const split = splitFinding(mix)
    expect(split.title).toContain("did not stay good")
    expect(split.text[0]).toBe(
      "It made 5.7% in practice and beat 1,000 of 1,000 random splits. In the final test it lost 8.3% and beat 446 of them."
    )
    expect(stoppedLine(mix)).toContain(
      "Crossing in practice, Average and Always buy in the final test"
    )
  })

  it("change with the numbers", () => {
    const other: Mix = structuredClone(mix)
    other.effect.final.member_fall = -0.01
    other.effect.final.member_total = 0.05
    other.random.final.beats_total = 990
    expect(fallFinding(other).title).toContain("did not make the falls smaller")
    expect(returnFinding(other).title).toBe("Mixing changed the return")
    expect(splitFinding(other).title).toContain("stayed good")
  })
})
