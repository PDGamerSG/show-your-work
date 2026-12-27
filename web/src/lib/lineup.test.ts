import { describe, expect, it } from "vitest"
import {
  curvePath,
  guessResult,
  histogram,
  oneYearNote,
  sharedRange,
  shuffled,
  verdictKind,
} from "./lineup"

describe("histogram", () => {
  const fakes = Array.from(
    { length: 999 },
    (_, i) => Math.sin(i * 12.9898) * 0.01
  )

  it("keeps every fake and splits them exactly at the real result", () => {
    for (const real of [-0.02, -0.004, 0, 0.0031, 0.02, fakes[17]]) {
      const bins = histogram(fakes, real)
      const total = bins.reduce((n, b) => n + b.count, 0)
      const lost = bins
        .filter((b) => !b.beatReal)
        .reduce((n, b) => n + b.count, 0)
      expect(total).toBe(999)
      expect(lost).toBe(fakes.filter((x) => x < real).length)
    }
  })

  it("copes with no fakes, missing fakes and identical fakes", () => {
    expect(histogram([], 0.1)).toEqual([])
    expect(histogram([null, null], 0.1)).toEqual([])
    expect(histogram([0, 0, null, 0], 0).reduce((n, b) => n + b.count, 0)).toBe(
      3
    )
  })
})

describe("curves", () => {
  it("share one range that includes zero", () => {
    const [low, high] = sharedRange([
      [0.01, 0.02],
      [0.03, null],
    ])
    expect(low).toBeLessThanOrEqual(0)
    expect(high).toBeGreaterThan(0.03)
    expect(sharedRange([[0, 0]])).toEqual([-0.01, 0.01])
  })

  it("lift the pen over a missing value", () => {
    const path = curvePath([0, 1, null, 1], [0, 1], 30, 10)
    expect(path).toBe("M0.0 10.0L10.0 0.0M30.0 0.0")
  })
})

describe("answers", () => {
  it("names the pick and the real curve", () => {
    expect(guessResult(2, 2)).toBe("You picked C, and C is the real one.")
    expect(guessResult(0, 5)).toBe("You picked A. The real one is F.")
  })

  it("reads an unknown verdict as can't tell", () => {
    expect(verdictKind("Better than luck")).toBe("better")
    expect(verdictKind("No better than luck")).toBe("worse")
    expect(verdictKind("something else")).toBe("unsure")
  })
})

describe("one-year warning", () => {
  it("speaks only when most of the gain came from one year", () => {
    expect(oneYearNote(2008, 0.75)).toContain("75% of its gain came from 2008")
    expect(oneYearNote(2008, 1.3)).toContain("The other years together lost")
    expect(oneYearNote(2008, 0.5)).toBeNull()
    expect(oneYearNote(2008, null)).toBeNull()
    expect(oneYearNote()).toBeNull()
  })
})

describe("shuffle", () => {
  const lineup = {
    factor: "trend" as const,
    dates: [],
    curves: [[0], [1], [2], [3], [4], [5]],
    real_index: 4,
    all_fakes: [],
  }

  it("keeps all six curves and still knows the real one", () => {
    const places = new Set<number>()
    for (let i = 0; i < 200; i++) {
      const mixed = shuffled(lineup)
      expect(mixed.curves[mixed.real_index]).toEqual([4])
      expect(mixed.curves.flat().sort()).toEqual([0, 1, 2, 3, 4, 5])
      places.add(mixed.real_index)
    }
    expect(places.size).toBe(6)
  })
})
