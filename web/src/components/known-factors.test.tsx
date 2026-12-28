import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { KnownFactors } from "./known-factors"
import { forgetAll } from "@/lib/data"
import type { KnownFactors as Facts } from "@/lib/types"

const fit = (explained: number, left: number, low: number, high: number) => ({
  explained,
  left,
  low,
  high,
  t: (3.92 * left) / (high - low),
})
const practice: Facts = {
  label: "After",
  months: 144,
  ours: -0.006,
  ...fit(0.053, -0.0083, -0.0227, 0.0062),
  baskets: [{ name: "carry", yearly: 0.028, weight: 0.05, t: 1.3 }],
  daily: fit(0.097, -0.0083, -0.0225, 0.0058),
  slower_momentum: fit(0.124, -0.0069, -0.021, 0.0072),
  holding: { middle: 4, average: 14.72, traded_a_year: 10.2 },
}
const final: Facts = {
  ...practice,
  months: 120,
  ours: 0.0121,
  ...fit(0.116, 0.0117, -0.0033, 0.0267),
  slower_momentum: fit(0.064, 0.0067, -0.007, 0.0204),
  holding: { middle: 6, average: 15.08, traded_a_year: 13.18 },
}
const show = (period: "development" | "final", ours: object = final) => {
  vi.stubGlobal(
    "fetch",
    async (url: string) =>
      new Response(JSON.stringify(url.includes("final") ? ours : practice))
  )
  render(<KnownFactors period={period} />)
}

afterEach(() => {
  cleanup()
  forgetAll()
  vi.unstubAllGlobals()
})

it("gives the overlap and what is left, and does not call it skill", async () => {
  show("final")
  expect(
    await screen.findByText(/explain 12% of our\s+monthly ups and downs/)
  ).toBeTruthy()
  expect(screen.getByText(/luck could explain what is left/)).toBeTruthy()
  expect(screen.getByText(/Low overlap is not proof of skill/)).toBeTruthy()
  expect(screen.getByText(/practice years leaves −0.8%/)).toBeTruthy()
  expect(screen.getByText(/after the result/)).toBeTruthy()
})

it("does not compare practice with itself", async () => {
  show("development")
  expect(await screen.findByText(/explain 5% of our/)).toBeTruthy()
  expect(screen.queryByText(/practice years leaves/)).toBeNull()
})

it("changes its words when the numbers do", async () => {
  show("final", { ...final, ...fit(0.8, 0.02, 0.01, 0.03) })
  expect(
    await screen.findByText(/most of our ups and downs are theirs/)
  ).toBeTruthy()
  expect(screen.getByText(/What is left is above zero/)).toBeTruthy()
})

it("refuses a file whose range does not hold its own answer", async () => {
  show("final", { ...final, low: 0.02 })
  expect(await screen.findByText(/does not match docs\/WEB_DATA/)).toBeTruthy()
})
