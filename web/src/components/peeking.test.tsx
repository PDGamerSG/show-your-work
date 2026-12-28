import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import { drawnPrices, firstCut } from "@/lib/peeking"
import type { Cut, Peeking as PeekingData } from "@/lib/types"
import { Peeking } from "./peeking"

const cut = (at: number, cheats_changed: number[], changed = 0): Cut => ({
  date: `2010-0${at + 1}-28`,
  replaced: 1234,
  decisions: 100 * (at + 1),
  decisions_changed: changed,
  balances: 10,
  balances_changed: 0,
  later: 40,
  later_changed: 20,
  cheats_changed,
  path: [9, 9, 9].slice(at + 1),
})

const data = (cuts = [cut(0, [3, 8]), cut(1, [0, 7]), cut(2, [4, 9])]) =>
  ({
    label: "Looked at after.",
    currency: "EUR",
    prices: cuts.map((_, i) => i + 1),
    cuts,
    honest: { development: -0.07, final: 0.12 },
    cheats: [
      { fixings: 1, reach: 9, caught: 2, development: -0.1, final: 0.1 },
      { fixings: 2, reach: 18, caught: 3, development: 0.76, final: 0.7 },
    ],
  }) as PeekingData

const show = (file: unknown) => {
  vi.stubGlobal("fetch", async (url: string) =>
    url.endsWith("peeking.json")
      ? new Response(JSON.stringify(file))
      : new Response("", { status: 404 })
  )
  return render(<Peeking />)
}

beforeEach(forgetAll)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("clears our system, catches a cheat and admits when one slips past", async () => {
  const user = userEvent.setup()
  show(data())
  // It opens on the first cut from the middle that catches both cheats.
  expect(await screen.findByText("0 of 300")).toBeTruthy()
  expect(screen.getByText("No sign of peeking.")).toBeTruthy()
  expect(screen.getByText(/20 of 40 later actions changed/)).toBeTruthy()
  const claim = /before its recorded publication date/
  expect(screen.getByText(claim)).toBeTruthy()

  await user.click(screen.getByRole("button", { name: /1 day early/ }))
  expect(screen.getByText("4 of 300")).toBeTruthy()
  expect(screen.getByText("Caught.")).toBeTruthy()
  expect(screen.queryByText(claim)).toBeNull()

  fireEvent.change(screen.getByRole("slider", { name: "Cut date" }), {
    target: { value: "1" },
  })
  expect(screen.getByText("0 of 200")).toBeTruthy()
  expect(screen.getByText("Not caught at this date.")).toBeTruthy()

  await user.click(screen.getByRole("button", { name: /2 days early/ }))
  expect(screen.getByText("7 of 200")).toBeTruthy()
})

it("does not hide it if our own system peeked", async () => {
  show(data([{ ...cut(0, [1, 1], 5), path: [] }]))
  expect(await screen.findByText("5 of 100")).toBeTruthy()
  expect(screen.getByText("It peeked.")).toBeTruthy()
  expect(screen.queryByText("No sign of peeking.")).toBeNull()
  expect(screen.getByText("1 of 1")).toBeTruthy()
})

it("shows what each cheat would have earned, and the label", async () => {
  show(data())
  expect(await screen.findByText("+76.0%")).toBeTruthy()
  expect(screen.getByText("2 of 3")).toBeTruthy()
  expect(screen.getByText(/Looked at after\./)).toBeTruthy()
})

it("refuses a file whose lines do not fit the cuts", async () => {
  show(data([cut(0, [1, 1])]))
  expect(await screen.findByText(/does not match/)).toBeTruthy()
})

it("still works when the receipt is missing", async () => {
  show(data())
  expect(await screen.findByText(/receipt\.json is not here/)).toBeTruthy()
  expect(await screen.findByText("0 of 300")).toBeTruthy()
})

it("draws the real price up to the cut and the made-up one after it", () => {
  const rows = drawnPrices(data(), 1)
  expect(rows.map((r) => r.real)).toEqual([1, 2, null])
  expect(rows.map((r) => r.made_up)).toEqual([null, 2, 9])
})

it("starts in the middle when no cut catches every cheat", () => {
  expect(firstCut([cut(0, [0, 1]), cut(1, [0, 1]), cut(2, [0, 0])])).toBe(1)
})
