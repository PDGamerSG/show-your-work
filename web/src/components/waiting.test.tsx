import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import type { Period, Waiting as Facts } from "@/lib/types"
import {
  longestSentence,
  startSentences,
  waitingTitle,
  waitText,
} from "@/lib/waiting"
// The published files, so these tests also hold the words to their numbers.
import practiceEquity from "../../public/data/development/equity.json?raw"
import practiceFile from "../../public/data/development/waiting.json?raw"
import finalEquity from "../../public/data/final/equity.json?raw"
import finalFile from "../../public/data/final/waiting.json?raw"
import { Waiting } from "./waiting"

const final: Facts = JSON.parse(finalFile)

const show = async (period: Period) => {
  const [waits, equity] =
    period === "final"
      ? [finalFile, finalEquity]
      : [practiceFile, practiceEquity]
  vi.stubGlobal(
    "fetch",
    async (url: string) =>
      new Response(url.endsWith("equity.json") ? equity : waits)
  )
  const view = render(<Waiting period={period} />)
  await screen.findByRole("slider")
  return view.container
}
const said = () => screen.getByRole("status").textContent

beforeEach(() => {
  forgetAll()
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("starts at the first month and tells the wait for the month picked", async () => {
  await show("final")
  expect(said()).toContain("From 2 Jan 2017")
  expect(said()).toContain("ahead for good after 5 months, on 5 Jun 2017")
  const slider = screen.getByRole("slider")
  // September 2020 is month 44, counted from January 2017 as 0.
  fireEvent.change(slider, { target: { value: "44" } })
  expect(slider.getAttribute("aria-valuetext")).toBe("Sep 2020")
  expect(said()).toContain("From 1 Sep 2020")
  expect(said()).toContain("after 6.2 years, on 27 Nov 2026")
  expect(said()).toContain("5.7% below your start")
  await userEvent.click(screen.getByRole("button", { name: /earlier/ }))
  expect(slider.getAttribute("aria-valuetext")).toBe("Aug 2020")
})

it("stops at both ends of the months", async () => {
  await show("final")
  const button = (name: RegExp) =>
    screen.getByRole<HTMLButtonElement>("button", { name })
  expect(button(/earlier/).disabled).toBe(true)
  fireEvent.change(screen.getByRole("slider"), {
    target: { value: String(final.starts.length - 1) },
  })
  expect(button(/later/).disabled).toBe(true)
})

it("says that most practice starts were not ahead, and why", async () => {
  const page = (await show("development")).textContent
  expect(page).toContain(
    "From 3,067 of 3,072 start days, you were not ahead at the end"
  )
  expect(said()).toContain("never have been ahead for good")
  expect(said()).toContain("7.3% below your start")
  expect(page).toContain("The test ended 11.1% below its highest balance")
  expect(page).toContain("The high of 15 Nov 2005 was never reached again")
})

it("names the published waits", () => {
  expect(waitingTitle(final)).toBe(
    "The middle wait to be ahead for good was 3.5 years"
  )
  expect(longestSentence(final)).toContain(
    "6.2 years, from 1 Sep 2020 to 18 Nov 2026"
  )
  expect(longestSentence({ ...final, longest_below_high: null })).toContain(
    "never below"
  )
})

it("uses days, then months, then years", () => {
  expect([1, 59, 60, 700, 731, 2269].map(waitText)).toEqual([
    "1 day",
    "59 days",
    "2 months",
    "23 months",
    "2.0 years",
    "6.2 years",
  ])
})

it("does not call a tiny fall a fall", () => {
  const start = { ...final.starts[0], deepest: -0.0001 }
  expect(startSentences(final, start)[1]).toContain("never fell clearly")
})
