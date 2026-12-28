import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import type { Money as MoneyData } from "@/lib/types"
import { Money } from "./money"

const nothing = { price: 0, interest: 0, costs: 0, markup: 0, net: 0 }
const gain = { price: 90, interest: 20, costs: -30, markup: -10, net: 70 }

const data = (bridge: typeof gain, change: Partial<MoneyData> = {}) =>
  ({
    label: "Looked at after the development result.",
    answer: "The plain answer.",
    bridge,
    factors: { answer: "", rows: [], total: bridge },
    system: {
      label: "Looked at after the development result.",
      answer: "",
      beaten: 0,
      fakes: 999,
      real_net: bridge.net,
      middle_fake: 0,
    },
    rules: { answer: "", rows: [] },
    storms: { answer: "No storms.", total: 0, between: 0, episodes: [] },
    ...change,
  }) as MoneyData

const show = (money: MoneyData) => {
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify(money)))
  return render(<Money period="final" />)
}

beforeEach(forgetAll)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("shows a gain as a gain, with the label on the late test", async () => {
  const { container } = show(data(gain))
  expect(await screen.findByText("The plain answer.")).toBeTruthy()
  expect(screen.getAllByText("+$70").length).toBeGreaterThan(0)
  expect(
    screen.getByText(/Looked at after the result. Not promised in advance/)
  ).toBeTruthy()
  expect(
    screen.getByText(/does not show that the profit is above/)
  ).toBeTruthy()
  expect(container.querySelectorAll(".bg-for")).toHaveLength(2)
  expect(container.querySelectorAll(".bg-against")).toHaveLength(2)
})

it("says so when no storm came", async () => {
  show(data(gain))
  expect(await screen.findByText("No storms to show")).toBeTruthy()
})

it("draws no bars and prints no nonsense when nothing was traded", async () => {
  const { container } = show(data(nothing))
  expect(await screen.findByText("Nothing to explain")).toBeTruthy()
  expect(container.querySelectorAll(".bg-for, .bg-against")).toHaveLength(0)
  expect(container.innerHTML).not.toMatch(/NaN|Infinity|undefined|−\$0/)
})

it("says each word for a rule", async () => {
  const rule = (word: string, times_used: number) => ({
    rule: word,
    name: word,
    what_it_does: "",
    what_it_did: "",
    times_used,
    return_with: 0.01,
    return_without: 0,
    effect_low: 0.001,
    effect_high: 0.02,
    word,
  })
  const rows = [
    rule("helped", 1),
    rule("hurt", 1),
    rule("can't tell", 1),
    rule("never used", 0),
  ]
  show(data(gain, { rules: { answer: "", rows } }))
  // Once in the table and once in the list for phones.
  for (const word of ["Helped", "Hurt", "Can't tell", "Never used"])
    expect(await screen.findAllByText(word)).toHaveLength(2)
})
