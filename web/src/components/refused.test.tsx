import { cleanup, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll, load } from "@/lib/data"
import type { Index, Refused } from "@/lib/types"
import { readDay } from "@/lib/use-day-link"
// The published files, so these tests also hold the words to their numbers.
import practiceFile from "../../public/data/development/refused.json?raw"
import finalFile from "../../public/data/final/refused.json?raw"
import { RefusedTrades } from "./refused"

const final: Refused = JSON.parse(finalFile)
const practice: Refused = JSON.parse(practiceFile)
const index = { periods: ["development", "final"] } as Index

beforeEach(forgetAll)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("counts orders and wishes, and never adds up money", () => {
  const { container } = render(<RefusedTrades data={final} period="final" />)
  const text = container.textContent
  expect(text).toContain("Our rules refused 74 orders. For 66,")
  expect(text).toContain("The other 8 came during the wait after a stop")
  expect(text).toContain("cut 26 orders down to fit")
  expect(text).toContain("That makes 20 wishes")
  expect(text).toContain("After 12 of the 20 wishes")
  expect(text).toContain(
    "After 7, it moved the other way. After 1, it hardly moved."
  )
  expect(text).toContain("too few to judge the rules")
  expect(text).toContain("leave out costs and interest")
  expect(text).toContain("Looked at after the final result")
  expect(text).not.toContain("$")
})

it("has its own counts for practice", () => {
  const { container } = render(
    <RefusedTrades data={practice} period="development" />
  )
  expect(container.textContent).toContain("Our rules refused 47 orders")
  expect(container.textContent).toContain("After 7 of the 17 wishes")
  expect(container.textContent).toContain("After 10, it moved the other way.")
  expect(container.textContent).not.toContain("it hardly moved")
})

it("shows six wishes, folds away the rest, and says each outcome in words", () => {
  render(<RefusedTrades data={final} period="final" />)
  const [first, others] = screen.getAllByRole("table", { hidden: true })
  const rows = within(first).getAllByRole("row").slice(1)
  expect(rows).toHaveLength(6)
  expect(rows[0].textContent).toMatch(
    /Buy.*New Zealand dollar.*9 May to 12 May 2017, 4 trading days.*Waiting after a stop.*\+4.0%.*The way we voted/
  )
  // A sell order, and the price rose.
  expect(rows[2].textContent).toMatch(
    /Sell.*Norwegian krone.*On 15 May 2018, 1 trading day.*Too little room.*\+0.5%.*The other way/
  )
  expect(others.closest("details")?.open).toBe(false)
  expect(
    within(others).getAllByRole("row", { hidden: true }).slice(1)
  ).toHaveLength(14)
})

it("links every wish to its first day", () => {
  render(<RefusedTrades data={final} period="final" />)
  const links = screen.getAllByRole("link", { hidden: true })
  expect(links[0].getAttribute("href")).toBe("#day=2017-05-09-NZD&period=final")
  expect(
    links.map((link) => readDay(link.getAttribute("href")!, index)?.choice)
  ).toEqual(final.runs.map((r) => ({ date: r.first, currency: r.currency })))
})

it("copes with an unknown move and with nothing refused", () => {
  const unknown = { ...final, runs: [{ ...final.runs[0], next_20: null }] }
  const view = render(<RefusedTrades data={unknown} period="final" />)
  expect(screen.getByText(/Not known: too close to the end/)).toBeTruthy()
  expect(view.container.textContent).toContain("For 1, we do not know yet.")
  view.rerender(<RefusedTrades data={{ ...final, runs: [] }} period="final" />)
  expect(screen.getByText("Nothing was refused")).toBeTruthy()
})

it("rejects a file whose days do not add up to its counts", async () => {
  vi.stubGlobal("fetch", async () => Response.json(final))
  expect((await load.refused("final")).runs).toHaveLength(20)
  forgetAll()
  vi.stubGlobal("fetch", async () => Response.json({ ...final, no_room: 65 }))
  await expect(load.refused("final")).rejects.toMatchObject({ kind: "broken" })
})
