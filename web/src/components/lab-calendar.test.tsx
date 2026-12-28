import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import {
  armsAnswer,
  type CalendarFacts,
  calendarTitle,
  isCalendar,
  newsAnswer,
  seasonsAnswer,
  turnAnswer,
  turnTradeAnswer,
} from "@/lib/lab-calendar"
// The published file, so these tests also hold the words to their numbers.
import file from "../../public/data/lab/calendar.json?raw"
import { Calendar } from "./lab-calendar"

const facts: CalendarFacts = JSON.parse(file)

const show = async (body = file) => {
  vi.stubGlobal("fetch", async () => new Response(body))
  const view = render(<Calendar />)
  await screen.findAllByRole("heading", { level: 3 })
  return view.container
}

beforeEach(forgetAll)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("shows all 108 pairs with a sign, and says nothing about later yet", async () => {
  await show()
  const cells = within(screen.getByRole("grid")).getAllByRole("button")
  expect(cells).toHaveLength(108)
  expect(
    cells.every((cell) => /^[+−]\d\.\d$|^0\.0$/.test(cell.innerHTML))
  ).toBe(true)
  expect(screen.getByRole("status").textContent).toBe("Nothing is picked yet.")
})

it("shows what the strongest practice month did later", async () => {
  await show()
  await userEvent.click(
    screen.getByRole("button", {
      name: "Australian dollar, April, +2.4%, stood out",
    })
  )
  const said = screen.getByRole("status").textContent
  expect(said).toContain("The Australian dollar in April, the strongest of all")
  expect(said).toContain(
    "In practice: +2.4% on average, and a rise in 10 of 12 years"
  )
  expect(said).toContain("In the final test: +0.5% on average")
  expect(said).toContain("less than half of the move was left")
  expect(said).toContain("at least one of them this clear in 37% of tries")
})

it("has a button that finds the strongest one", async () => {
  await show()
  await userEvent.click(
    screen.getByRole("button", { name: "Show me the strongest" })
  )
  expect(screen.getByRole("button", { pressed: true, name: /April/ })).toBe(
    screen.getByRole("button", { name: /^Australian dollar, April/ })
  )
})

it("moves through the grid with the arrow keys, after one Tab stop", async () => {
  await show()
  const grid = screen.getByRole("grid")
  const stops = within(grid)
    .getAllByRole("button")
    .filter((cell) => cell.tabIndex === 0)
  expect(stops).toHaveLength(1)
  stops[0].focus()
  await userEvent.keyboard("{ArrowUp}{ArrowDown}{ArrowRight}{ArrowRight}")
  expect(document.activeElement?.getAttribute("aria-label")).toMatch(
    /^British pound, February/
  )
  await userEvent.keyboard("{Enter}")
  expect(screen.getByRole("status").textContent).toContain(
    "The British pound in February"
  )
})

it("changes the years of the rate news", async () => {
  await show()
  const table = () =>
    screen.getByRole("table", { name: /around a rate change/ }).textContent
  expect(table()).toContain(`${facts.news.final.rise.events} rises`)
  // This range leaves out zero by a hair, so its end must not show as zero.
  expect(table()).toMatch(/−0\.72 to −0\.00\d/)
  await userEvent.click(screen.getByRole("button", { name: "Practice" }))
  expect(table()).toContain(`${facts.news.development.rise.events} rises`)
})

it("states each answer as the file has it", async () => {
  const text = (await show()).textContent
  expect(calendarTitle(facts)).toBe(
    "The months that stood out in practice did not stand out later"
  )
  expect(seasonsAnswer(facts.seasons).join(" ")).toBe(
    "8 of 108 pairs stood out on their own in practice. Luck gives about 5.4, and it gives 8 or more in 24% of tries. " +
      "When we correct for having looked at 108 pairs, 1 is left: the British pound in April, with +2.1% in practice and +0.4% later. " +
      "Of the 8, 6 kept the direction in the final test, and none stood out again. Luck would give about 4 and 0.2."
  )
  expect(turnAnswer(facts.turn)).toContain("both likely ranges include zero")
  expect(turnTradeAnswer(facts.turn)).toBe(
    "The trade lost money in both periods."
  )
  expect(newsAnswer(facts.news)).toContain(
    "2 of 12 likely ranges after the news leave out zero. Luck gives about 0.6."
  )
  expect(armsAnswer(facts.news)).toContain("Both versions did worse")
  expect(text).toContain("Tested after the final result")
  expect(text).toContain("not what the market expected")
})

it("takes the words from the data when the data say something else", () => {
  const other = structuredClone(facts)
  other.seasons.stayed = 3
  other.turn.final.low = 0.0001
  other.turn.final.trade.total_return = 0.02
  for (const period of ["development", "final"] as const)
    for (const arm of ["no_new", "closed_too"] as const)
      other.news[period].arms[arm].difference = {
        yearly: 0.02,
        low: 0.01,
        high: 0.03,
      }
  expect(calendarTitle(other)).toMatch(/^3 of 8 months .* also stood out later/)
  expect(turnAnswer(other.turn)).toContain("in one of the two periods")
  expect(turnTradeAnswer(other.turn)).toContain(
    "lost money in practice and not"
  )
  expect(armsAnswer(other.news)).toBe(
    "Both versions did better than our system in both periods. 4 of 4 likely ranges leave out zero."
  )
})

it("refuses a file with a missing pair, move or arm", async () => {
  expect(isCalendar(facts)).toBe(true)
  const lessPairs = structuredClone(facts)
  lessPairs.seasons.cells.pop()
  const lessMoves = structuredClone(facts)
  delete lessMoves.news.final.cut.moves.after_20
  const lessArms = structuredClone(facts) as unknown as {
    news: { final: { arms: Record<string, unknown> } }
  }
  delete lessArms.news.final.arms.closed_too
  expect([lessPairs, lessMoves, lessArms].map(isCalendar)).toEqual([
    false,
    false,
    false,
  ])
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify(lessPairs)))
  render(<Calendar />)
  expect(await screen.findByText(/does not match docs/)).toBeTruthy()
})
