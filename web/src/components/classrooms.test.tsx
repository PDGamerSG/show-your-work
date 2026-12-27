import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import { Classrooms } from "./classrooms"

const classes = (joined: number) =>
  [4, 8, 2, 4].map((growth, i) => ({
    name: `Hill ${i + 1}`,
    growth,
    joined: i < joined,
  }))
const share = { rate: 0.05, low: 0.04, high: 0.06 }
const classroom = {
  pupils_per_class: 25,
  examples: [
    {
      name: "Reading club",
      effect: 0,
      classes: classes(2),
      verdict: "Can't tell",
      gap: 3,
      fakes_beaten: 897,
      p: 0.103,
      fakes: Array.from({ length: 999 }, (_, i) => (i - 500) / 150),
    },
    {
      name: "New timetable",
      effect: 0,
      classes: classes(4),
      verdict: null,
      reason: "Every class joined, so there is no class to compare them with.",
    },
  ],
  trap: { worlds: 2000, by_class: share, by_pupil: { ...share, rate: 0.18 } },
}

beforeEach(() => {
  forgetAll()
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify(classroom)))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("shows the verdict only after the visitor has made a fake", async () => {
  render(<Classrooms />)
  const shuffle = await screen.findByRole("button", {
    name: "Shuffle the labels",
  })
  expect(screen.queryByText("Can't tell")).toBeNull()
  await userEvent.click(shuffle)
  await userEvent.click(
    screen.getByRole("button", { name: "Show all 999 fakes" })
  )
  expect(screen.getByText("Can't tell")).toBe(document.activeElement)
  expect(screen.getByText(/beat 897 of 999 fakes/)).toBeTruthy()
  // The real labels are back on the marks.
  expect(
    screen.getByRole("img", { name: /^Joined: Hill 1 \+4.0, Hill 2 \+8.0\./ })
  ).toBeTruthy()
})

it("gives a reason and no verdict when every class joined", async () => {
  render(<Classrooms />)
  await userEvent.click(
    await screen.findByRole("tab", { name: "New timetable" })
  )
  expect(screen.getByText("No verdict")).toBeTruthy()
  expect(screen.getByText(/^Every class joined/)).toBeTruthy()
  expect(screen.queryByRole("button", { name: /Shuffle|Show all/ })).toBeNull()
})

it("says what it is: made up, untested, and not new", async () => {
  const { container } = render(<Classrooms />)
  await screen.findByRole("tab", { name: "Reading club" })
  for (const words of [
    /made-up data/,
    /Not tested with students/,
    /It is not new/,
  ])
    expect(container.textContent).toMatch(words)
  expect(container.querySelector("input, textarea")).toBeNull()
})
