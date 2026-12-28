import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { ChoosingWell } from "./choosing"
import { forgetAll } from "@/lib/data"
import type { Choosing } from "@/lib/types"

const part = (total: number, low: number, high: number) => ({
  total,
  low,
  high,
})
const practice: Choosing = {
  label: "After",
  dollar: part(7177, -137416, 153034),
  choosing: part(-17409, -99191, 66127),
  charges: 62725,
  net: -72957,
  hat: { tries: 9999, middle: 7095, as_good: 6723 },
}
const final: Choosing = {
  label: "After",
  dollar: part(202010, 53501, 356854),
  choosing: part(-21698, -109960, 66965),
  charges: 55903,
  net: 124409,
  hat: { tries: 9999, middle: 202537, as_good: 7008 },
}
const show = (period: "development" | "final", ours = final) => {
  vi.stubGlobal(
    "fetch",
    async (url: string) =>
      new Response(JSON.stringify(url.includes("final") ? ours : practice))
  )
  render(<ChoosingWell period={period} />)
}

afterEach(() => {
  cleanup()
  forgetAll()
  vi.unstubAllGlobals()
})

it("says the profit came from the dollar, and that this proves nothing", async () => {
  show("final")
  expect(
    await screen.findByText(/The profit came from the dollar/)
  ).toBeTruthy()
  expect(screen.getByText(/7,008 of 9,999 hats/)).toBeTruthy()
  expect(
    screen.getByText(/In practice the same\s+part made only \$7,177/)
  ).toBeTruthy()
})

it("claims nothing for practice", async () => {
  show("development")
  expect(
    await screen.findByText(/Neither part is clearly above or below zero/)
  ).toBeTruthy()
  expect(screen.queryByText(/prove we can time/)).toBeNull()
})

it("would say so if the choice of currency had helped", async () => {
  show("final", { ...final, choosing: part(50000, 1000, 90000) })
  expect(await screen.findByText(/choice of currency helped/)).toBeTruthy()
})
