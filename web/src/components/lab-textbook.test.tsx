import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import {
  isTextbook,
  januaryTitle,
  linkWords,
  luckTitle,
  outOf100,
  textbookTitle,
  topTen,
  type Textbook as Facts,
} from "@/lib/lab-textbook"
// The published file, so these tests also hold the words to its numbers.
import file from "../../public/data/lab/textbook.json?raw"
import { Textbook } from "./lab-textbook"

const facts: Facts = JSON.parse(file)

const show = async (body = file) => {
  vi.stubGlobal("fetch", async () => new Response(body))
  const view = render(<Textbook />)
  await screen.findByLabelText("Rule")
  return view.container.textContent
}
const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }))
const said = () => screen.getByRole("status").textContent

beforeEach(forgetAll)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("says the finding first and opens on the best practice rule", async () => {
  const text = await show()
  expect(
    screen.getByRole("heading", {
      name: "The best of 68 textbook rules in practice came last in the final test",
    })
  ).toBeTruthy()
  expect(said()).toContain(
    "150-day average, checked monthly: in practice it made 16.2% and came 1st of 68. In the final test it lost 20.2% and came last."
  )
  expect(said()).toContain("reached our overall loss limit in the final test")
  expect(text).toContain("None of the ten best in practice made money")
  expect(text).toContain("18 made money in practice and 4 in the final test")
  expect(text).toContain("Tested after the final result")
})

it("shows what another rule did later", async () => {
  await show()
  await press("Next best in practice")
  expect(said()).toContain("New high or low of 100 days, leave at 50")
  expect(said()).toContain("made 11.9% and came 2nd of 68")
  await userEvent.selectOptions(
    screen.getByLabelText("Rule"),
    "High interest and cheap"
  )
  expect(said()).toContain("made 7.7% and came 1st")
  await press("Best in practice")
  expect(said()).toContain("150-day average")
})

it("keeps every rule, family and January within reach", async () => {
  await show()
  const tables = screen.getAllByRole("table")
  const rows = (i: number) => within(tables[i]).getAllByRole("row").length - 1
  expect(rows(0)).toBe(facts.families.length)
  expect(rows(1)).toBe(68)
  expect(rows(3)).toBe(21)
  expect(
    within(screen.getByLabelText("Rule")).getAllByRole("option")
  ).toHaveLength(68)
})

it("tells the January, luck and learned results with their limits", async () => {
  const text = await show()
  expect(text).toContain("It beat the middle rule in 8 of them")
  expect(text).toContain("Best so far, every January−24.4%")
  expect(text).toContain("the best of 68 lucky rules does as well in 98 of 100")
  expect(text).toContain("4.9% for practice and 6.6% for the final test")
  expect(text).toContain("none of the 2 learned rules did better")
  expect(text).toContain("47th in practice and 1st in the final test")
  expect(text).toContain("That does not prove skill")
})

it("changes its words when the numbers change", () => {
  const kind = structuredClone(facts)
  kind.outcome.its_place = 3
  kind.outcome.top_ten_made = 6
  kind.januaries.total = 0.3
  kind.luck.final.p = 0.02
  expect(textbookTitle(kind)).toMatch(/came 3rd in the final test$/)
  expect(topTen(kind)).toBe(
    "Of the ten best in practice, 6 made money in the final test."
  )
  expect(januaryTitle(kind)).toMatch(/better than the middle rule/)
  expect(luckTitle(kind)).toMatch(/in one test of two/)
  expect(linkWords(0.6)).toMatch(/stay good/)
  expect([0.9979, 0.98, 0.001].map(outOf100)).toEqual([
    "more than 99 of 100",
    "98 of 100",
    "fewer than 1 of 100",
  ])
})

it("refuses a file that does not add up", async () => {
  expect(isTextbook(facts)).toBe(true)
  const short = structuredClone(facts)
  short.rules.pop()
  expect(isTextbook(short)).toBe(false)
  const lost = structuredClone(facts)
  lost.januaries.picks[0].rule = 99
  expect(isTextbook(lost)).toBe(false)
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify(short)))
  render(<Textbook />)
  expect(await screen.findByText(/does not match docs/)).toBeTruthy()
})
