import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import {
  isReady,
  readYear,
  readyTitle,
  zoneOf,
  type ReadyFacts,
} from "@/lib/lab-ready"
// The published file, so these tests also hold the words to their numbers.
import file from "../../public/data/lab/ready.json?raw"
import { Ready } from "./lab-ready"

const facts: ReadyFacts = JSON.parse(file)

const show = async (body = file) => {
  vi.stubGlobal("fetch", async () => new Response(body))
  const view = render(<Ready />)
  await screen.findByRole("slider")
  return view.container
}

beforeEach(forgetAll)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("says first that it is not ready, and counts from the list", async () => {
  await show()
  expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(
    "Not ready for real money: 3 of 12 checks are met"
  )
  const words = screen
    .getAllByText(/^(Met|Not met|Not started)$/, { selector: "li p" })
    .map((p) => p.textContent)
  expect(words).toHaveLength(facts.rows.length)
  expect(words.filter((word) => word === "Met")).toHaveLength(facts.met)
})

it("shows every check with its own sentence, and links to the proof", async () => {
  const page = await show()
  for (const row of facts.rows) {
    expect(page.textContent).toContain(row.check)
    expect(page.textContent).toContain(row.now)
  }
  const link = screen.getByRole("link", { name: "Leaving one out" })
  expect(link.getAttribute("href")).toBe("#leaving-out")
})

it("reads a made-up year aloud as the slider moves", async () => {
  const page = await show()
  const status = screen.getByRole("status")
  const slider = screen.getByRole("slider")
  expect(page.querySelectorAll("[data-year]")).toHaveLength(22)
  expect(status.textContent).toMatch(/^In the middle half\. 11 of 22/)

  fireEvent.change(slider, { target: { value: "-70" } })
  expect(status.textContent).toMatch(
    /Worse than every tested year.*All 22 tested years did better.*misled us/
  )
  expect(slider.getAttribute("aria-valuetext")).toContain("−7.0%")

  fireEvent.change(slider, { target: { value: "80" } })
  expect(status.textContent).toMatch(
    /Better than every tested year.*All 22 tested years did worse.*before you trust it/
  )
})

it("says that landing inside the band proves nothing", async () => {
  const text = (await show()).textContent
  expect(text).toContain("Landing inside the band proves nothing about an edge")
  expect(text).toContain("96% of them landed inside the band too")
  expect(text).toContain("1 chance in 23")
  expect(text).toContain("2026 is not a full year. It stops on 24 Dec 2026")
  expect(text).toContain(
    "about 31 years of record before its chance of passing a test for luck reaches 80%"
  )
  for (const stop of facts.stops) expect(text).toContain(stop)
  const table = within(screen.getByRole("table"))
  expect(
    table.getByRole("row", { name: "Lost money 11 of 22 2,792 of 5,124" })
  ).toBeTruthy()
})

it("puts a year that sits on an edge in the calmer zone, as the code does", () => {
  const { band } = facts
  const step = 0.00001
  expect(zoneOf(band.lowest - step, band)).toBe("below")
  expect(zoneOf(band.lowest, band)).toBe("low")
  expect(zoneOf(band.lower - step, band)).toBe("low")
  expect(zoneOf(band.lower, band)).toBe("middle")
  expect(zoneOf(band.upper, band)).toBe("middle")
  expect(zoneOf(band.upper + step, band)).toBe("high")
  expect(zoneOf(band.highest, band)).toBe("high")
  expect(zoneOf(band.highest + step, band)).toBe("above")
  expect(readYear(facts, band.highest).zone.id).toBe("high")
})

it("changes its title only when every check is met", () => {
  const done = structuredClone(facts)
  done.met = done.rows.length
  expect(readyTitle(done)).toBe("All 12 checks are met today")
})

it("refuses a file whose count or band cannot be right", async () => {
  expect(isReady(facts)).toBe(true)
  expect(isReady({ ...facts, met: 11 })).toBe(false)
  expect(isReady({ ...facts, band: { ...facts.band, lower: 0.5 } })).toBe(false)
  expect(isReady({ ...facts, rows: [{ ...facts.rows[0], state: "ok" }] })).toBe(
    false
  )
  vi.stubGlobal("fetch", async () => new Response('{"label": ""}'))
  render(<Ready />)
  expect(await screen.findByText(/does not match docs/)).toBeTruthy()
})
