import { readFileSync } from "node:fs"
import { expect, it } from "vitest"
import { trailsOf } from "./trails"
import type { Lineup } from "./types"

const lineups: Lineup[] = JSON.parse(
  readFileSync("public/data/final/lineup.json", "utf8")
)

it("draws every curve, and marks one real curve for each factor", () => {
  const trails = trailsOf(lineups)
  expect(trails).toHaveLength(30)
  expect(trails.filter((t) => t.real)).toHaveLength(5)
  expect(trails.slice(-5).every((t) => t.real)).toBe(true)
})

it("starts every trail at zero and ends it where the curve ends", () => {
  const ends = trailsOf(lineups).map((t) => {
    expect(t.values[0]).toBe(0)
    return t.values.at(-1)!
  })
  const saved = lineups.flatMap((l) => l.curves.map((c) => c.at(-1)!)).sort()
  ends.sort().forEach((end, i) => expect(end).toBeCloseTo(saved[i], 9))
})
