import { expect, it } from "vitest"
import { gap, place, points, shuffled } from "./classroom"

const classes = [4, 8, 2, 4].map((growth, i) => ({
  name: `Hill ${i + 1}`,
  growth,
  joined: i < 2,
}))

it("works out the gap by hand: (4 + 8) / 2 - (2 + 4) / 2 = 3", () => {
  expect(gap(classes, [true, true, false, false])).toBe(3)
  expect(gap(classes, [false, true, true, false])).toBe(1)
})

it("deals the same labels out again, every way equally often", () => {
  const labels = [true, true, false, false]
  const seen = new Map<string, number>()
  for (let i = 0; i < 6000; i++) {
    const fake = shuffled(labels)
    expect(fake.filter(Boolean)).toHaveLength(2)
    const key = fake.join()
    seen.set(key, (seen.get(key) ?? 0) + 1)
  }
  expect(labels).toEqual([true, true, false, false])
  expect(seen.size).toBe(6)
  for (const times of seen.values()) {
    expect(times).toBeGreaterThan(800)
    expect(times).toBeLessThan(1200)
  }
})

it("writes points with a sign, and never a signed zero", () => {
  expect([2.46, -1.24, 0, -0.04].map(points)).toEqual([
    "+2.5",
    "−1.2",
    "0.0",
    "0.0",
  ])
})

it("places a value on the line and never outside it", () => {
  expect([5, 0, 20].map((x) => place(x, [0, 10]))).toEqual([
    "50.00%",
    "0.00%",
    "100.00%",
  ])
})
