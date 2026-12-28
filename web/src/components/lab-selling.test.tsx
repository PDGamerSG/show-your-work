import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import { percent, signedPercent } from "@/lib/format"
import {
  entrySentences,
  firstPick,
  gapSentence,
  idOf,
  isSelling,
  moneyPlace,
  type Selling as Facts,
  sellingTitle,
  winRateTitle,
} from "@/lib/lab-selling"
// The published file, so these tests also hold the words to their numbers.
import file from "../../public/data/lab/selling.json?raw"
import { Selling } from "./lab-selling"

const facts: Facts = JSON.parse(file)

const show = async (body = file) => {
  vi.stubGlobal("fetch", async () => new Response(body))
  const view = render(<Selling />)
  await screen.findAllByRole("heading", { level: 3 })
  return view.container
}
const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }))

beforeEach(forgetAll)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("accepts the published file and refuses another shape", async () => {
  expect(isSelling(facts)).toBe(true)
  const mixed = structuredClone(facts)
  mixed.periods.final.ways.reverse()
  expect(isSelling(mixed)).toBe(false)
  vi.stubGlobal("fetch", async () => new Response('{"label": ""}'))
  render(<Selling />)
  expect(await screen.findByText(/does not match docs/)).toBeTruthy()
})

it("puts the win rate beside the money, in both periods, for any pick", async () => {
  await show()
  const status = screen.getByRole("status")
  for (const [name, id] of [
    ["Gain of 5%", "gain-0.05"],
    ["Hold 126", "hold-126"],
    ["Fall of 2%", "trail-0.02"],
  ]) {
    await press(name)
    for (const period of [facts.periods.development, facts.periods.final]) {
      const way = period.ways.find((w) => idOf(w) === id)!
      expect(status.textContent).toContain(
        `won ${percent(way.win_rate, 0)} of its trades and ${way.total_return < 0 ? "lost" : "made"} ${percent(Math.abs(way.total_return))}`
      )
    }
    const list = screen.getByRole("table", { name: /every way to sell/ })
    const yours = within(list).getAllByRole("row", { name: /your pick/ })
    expect(yours).toHaveLength(1)
    expect(yours[0].textContent).toContain(name)
  }
  await press("Our own exit")
  expect(status.textContent).not.toContain("Ours won")
})

it("opens on the way that won most often in practice, and lists them all", async () => {
  await show()
  expect(firstPick(facts)).toBe("gain-0.01")
  const list = screen.getByRole("table", { name: /every way to sell/ })
  // Two heading rows, then each way.
  expect(within(list).getAllByRole("row")).toHaveLength(2 + 14)
  expect(within(list).getByRole("row", { name: /your pick/ })).toBeTruthy()
  expect(screen.getAllByRole("button")).toHaveLength(14)
})

it("explains the word exit before it uses it", async () => {
  const text = (await show()).textContent!
  expect(text.indexOf("Traders call that rule the exit")).toBe(
    text.indexOf("exit") - "Traders call that rule the ".length
  )
})

it("takes the title from the data", () => {
  expect(sellingTitle(facts)).toBe(
    "No other way to sell was clearly better than ours"
  )
  const better = structuredClone(facts)
  better.periods.final.ways[3].against_own!.verdict = "better"
  expect(sellingTitle(better)).toBe(
    "No other way to sell clearly beat ours in both periods"
  )
  better.periods.development.ways[3].against_own!.verdict = "better"
  expect(sellingTitle(better)).toBe(
    "1 other way to sell clearly beat ours in both periods"
  )
})

it("says when the most frequent winner did not earn more", () => {
  expect(winRateTitle(facts)).toBe(
    "Winning more often meant more money in only one period"
  )
  const less = structuredClone(facts)
  less.periods.final.ways[0].total_return = 0.9
  expect(winRateTitle(less)).toBe("Winning more often did not mean more money")
  const { ways } = less.periods.final
  expect(moneyPlace(ways, ways[0])).toBe(1)
})

it("gives the range and calls it luck when it may be luck", () => {
  const way = facts.periods.final.ways.at(-1)!
  const { low, high } = way.against_own!
  expect(gapSentence(way)).toContain(
    `${signedPercent(low, 2)} to ${signedPercent(high, 2)}`
  )
  expect(gapSentence(way)).toContain("Luck alone could explain this")
})

it("shows both answers of the opening-day test", () => {
  const [all, far] = entrySentences(facts)
  expect(all).toContain("Of the 16 tests, none passed")
  expect(far).toContain("4 passed, none of them in practice")
})
