import { cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import { Lineup } from "./lineup"

const curves = Array.from({ length: 6 }, (_, i) => [0, i / 100])
const fakes = Array.from({ length: 999 }, (_, i) => (i - 500) / 100_000)
const lineup = [
  {
    factor: "trend",
    dates: ["2005-01-07", "2016-12-30"],
    curves,
    real_index: 3,
    all_fakes: fakes,
  },
]
const factors = [
  {
    factor: "trend",
    name: "Trend",
    question: "Has it been rising?",
    removal_lift: 0.001,
    fakes_beaten: 600,
    fakes: 999,
    verdict: "Can't tell",
  },
]

beforeEach(() => {
  forgetAll()
  vi.stubGlobal(
    "fetch",
    async (url: string) =>
      new Response(JSON.stringify(url.includes("lineup") ? lineup : factors))
  )
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it("does not give the answer away before a guess", async () => {
  const { container } = render(<Lineup period="final" />)
  await screen.findByRole("button", { name: /^Curve A/ })
  const curveButtons = screen.getAllByRole("button", { name: /^Curve/ })
  expect(curveButtons).toHaveLength(6)
  // Apart from the letter and the numbers, the six panels must be identical.
  const shapes = curveButtons.map((b) =>
    b.outerHTML
      .replace(/aria-label="[^"]*"/, "")
      .replace(/ d="[^"]*"/, "")
      .replace(/>[A-F]</, "><")
  )
  expect(new Set(shapes).size).toBe(1)
  expect(container.textContent).not.toMatch(
    /Can't tell|beat \d|Fake\b(?!s)|Your pick/
  )
})

it("shows the answer, the verdict and the warning after one guess", async () => {
  vi.spyOn(Math, "random").mockReturnValue(0.999) // keeps the curves in their order
  render(<Lineup period="final" />)
  await userEvent.click(await screen.findByRole("button", { name: /^Curve A/ }))
  await waitFor(() => expect(screen.getByText("Can't tell")).toBeTruthy())
  expect(screen.getByText(/You picked A. The real one is D./)).toBeTruthy()
  expect(screen.getByText(/One guess proves nothing/)).toBeTruthy()
  expect(
    screen.getByRole("button", { name: /^Curve D.*This one is real/ })
  ).toBeTruthy()
  // The first guess stands.
  await userEvent.click(screen.getByRole("button", { name: /^Curve D/ }))
  expect(screen.getByText(/You picked A/)).toBeTruthy()
})

it("keeps the page alive when one part has broken data", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  vi.stubGlobal(
    "fetch",
    async (url: string) =>
      new Response(
        JSON.stringify(
          url.includes("lineup") ? [{ ...lineup[0], dates: null }] : factors
        )
      )
  )
  render(<Lineup period="final" />)
  expect(await screen.findByText("This part could not be loaded")).toBeTruthy()
  expect(screen.getByRole("heading", { name: /Which curve/ })).toBeTruthy()
})
