import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
// The published file, so these tests also hold the words to its numbers.
import file from "../../public/data/tuning.json?raw"
import { Tuning } from "./tuning"

const show = async (body = file) => {
  vi.stubGlobal("fetch", async () => new Response(body))
  const view = render(<Tuning />)
  await screen.findByRole("heading", { level: 2 })
  return view
}
const press = async (name: string | RegExp) =>
  userEvent.click(await screen.findByRole("button", { name }))
const said = () => screen.getByRole("status").textContent

beforeEach(forgetAll)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("starts with our settings and shows a new practice result at once", async () => {
  await show()
  await press("3 votes")
  expect(said()).toContain("lost 3.0% in practice, 2005 to 2016")
  await press("Back to our settings")
  expect(said()).toContain("With our own settings, it lost 7.3%")
  expect(said()).toContain("568 trades, and its largest fall was 11.1%")
})

it("counts each mix once and keeps the best", async () => {
  const { container } = await show()
  const figures = () =>
    [...container.querySelectorAll("dl")]
      .find((list) => list.textContent?.includes("Mixes tried"))
      ?.textContent?.replace(/\s/g, "")
  await screen.findByText("none yet")
  await press("1 vote")
  await press("3 votes")
  await press("1 vote")
  expect(figures()).toBe("Practice−10.7%Bestsofar−3.0%Mixestried2of729")
})

it("keeps the final test closed until the visitor opens it", async () => {
  await show()
  await press("Find the best one for me")
  expect(said()).toContain("made 15.6% in practice")
  expect(screen.queryByText(/your mix lost/)).toBeNull()
  await press(/Open the locked years/)
  const answer = screen.getByRole("heading", { name: /your mix lost 14.5%/ })
  expect(document.activeElement).toBe(answer)
  expect(screen.getByText(/All ten of the best in practice lost/)).toBeTruthy()
  expect(screen.getByText(/they score 0.09/)).toBeTruthy()
  expect(
    screen.getByText(/It made money, but less than our own settings/)
  ).toBeTruthy()
  expect(screen.queryByRole("button", { name: /Open the locked/ })).toBeNull()
})

it("warns about a mix picked after the final test was opened", async () => {
  await show()
  await press(/Open the locked years/)
  expect(screen.getByText(/our own mix made 12.4%/)).toBeTruthy()
  expect(screen.queryByText(/after seeing the final test/)).toBeNull()
  await press("1 vote")
  expect(screen.getByText(/after seeing the final test/)).toBeTruthy()
})

it("always says where our settings came and that the years are used up", async () => {
  const { container } = await show()
  expect(await screen.findByText("475th of 729")).toBeTruthy()
  expect(screen.getByText("13th")).toBeTruthy()
  expect(container.textContent).toContain("does not prove skill")
  expect(container.textContent).toContain("453 of the 729 mixes lost money")
  expect(container.textContent).toContain(
    "The middle one of the 729 mixes lost 4.2% in practice and lost 1.4% in the final test"
  )
  expect(container.textContent).toContain("never be used to choose settings")
  expect(container.textContent).toContain("Looked at after the final result")
})

it("refuses a file with a missing result", async () => {
  const broken = JSON.parse(file)
  broken.final.returns.pop()
  await show(JSON.stringify(broken))
  expect(await screen.findByText(/does not match docs/)).toBeTruthy()
})
