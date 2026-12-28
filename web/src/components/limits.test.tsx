/// <reference types="node" />
import { readFileSync } from "node:fs"
import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll, load } from "@/lib/data"
import { Risk } from "./limits"

beforeEach(() => {
  forgetAll()
  vi.stubGlobal(
    "fetch",
    async (url: string) =>
      new Response(
        readFileSync("public/" + url.slice(url.indexOf("data/")), "utf8")
      )
  )
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("compares the real crash with other days and both jump rules", async () => {
  const user = userEvent.setup()
  render(<Risk period="final" />)
  const table = within(
    await screen.findByRole("table", { name: /Balance changes/ })
  )
  expect(screen.getByText(/Looked at after the result/i)).toBeTruthy()
  expect(screen.getByText(/4 of 5 crashes/)).toBeTruthy()
  expect(screen.getByText(/chose 17%/)).toBeTruthy()
  expect(
    table.getByRole("row", { name: /On the worst day −2.27% −4.44%/ })
  ).toBeTruthy()
  expect(
    table.getByRole("row", { name: /Days losing over 2% 0.7% 22.2%/ })
  ).toBeTruthy()
  expect(table.getAllByText("−0.002%")).toHaveLength(2)
  await user.click(screen.getByRole("button", { name: /Pound vote/ }))
  expect(screen.getByText(/British pound \+6.4%/)).toBeTruthy()
  expect(table.getAllByText("−0.87%")).toHaveLength(2)
  await user.click(screen.getByText(/See all price moves/))
  expect(
    screen.getByRole("columnheader", { name: /Rule on.*4 Aug 2020/ })
  ).toBeTruthy()
})

it("explains the peaks and changes periods without borrowing final test positions", async () => {
  const user = userEvent.setup()
  const view = render(<Risk period="final" />)
  expect(
    await screen.findByText(/Closing the Australian dollar position/)
  ).toBeTruthy()
  expect(screen.getByText("21 Sep 2026")).toBeTruthy()
  expect(screen.getByText("100.2%")).toBeTruthy()
  expect(screen.getByText(/77 trading days above the cap in 19/)).toBeTruthy()
  const exits = screen.getAllByRole("link", { name: /AUD exit decision/ })
  expect(exits.map((a) => a.getAttribute("href"))).toEqual([
    "#day=2019-02-06-AUD&period=final",
    "#day=2026-09-18-AUD&period=final",
  ])
  view.rerender(<Risk period="development" />)
  expect(await screen.findByText("22 Apr 2005")).toBeTruthy()
  expect(screen.queryByText("21 Sep 2026")).toBeNull()
  expect(screen.queryByText(/AUD exit decision/)).toBeNull()
  expect(screen.getByText(/35 trading days above the cap in 10/)).toBeTruthy()
  await user.click(screen.getByRole("button", { name: /Covid/ }))
  expect(screen.getByText(/This happened after practice/)).toBeTruthy()
  expect(screen.getByText(/3,073 other practice days/)).toBeTruthy()
  expect(
    screen.getByRole("row", { name: /On the worst day −3.12% −3.12%/ })
  ).toBeTruthy()
})

it("lets the keyboard choose a delay and distinguishes averages", async () => {
  const user = userEvent.setup()
  render(<Risk period="final" />)
  const first = await screen.findByRole("button", { name: "On time, +12.4%" })
  first.focus()
  await user.keyboard("{ArrowRight}{ArrowRight}{Enter}")
  const second = screen.getByRole("button", { name: "2 fixings late, +1.8%" })
  expect(second.getAttribute("aria-pressed")).toBe("true")
  await user.click(
    screen.getByRole("button", { name: /Average, 21 to 40 fixings late/ })
  )
  expect(
    screen.getByText("Average, 21 to 40 fixings late").textContent
  ).toContain("−3.4%")
})

it("rejects incomplete crash, limit and delay data", async () => {
  vi.stubGlobal("fetch", async () =>
    Response.json({
      label: "Looked at after the result.",
      threshold: 0.02,
      franc_jump: 0.17,
      events: [{ on: {}, off: {} }],
      rows: [
        { name: "All positions", limit: 1.5, peak: 1, used: 0.67, note: "" },
      ],
      steps: [{ first: 20, last: 11, total: 0.04 }],
    })
  )
  for (const read of [load.crashes, load.limits, load.late])
    await expect(read("final")).rejects.toMatchObject({ kind: "broken" })
})

it("keeps the other checks usable if a file is missing", async () => {
  const fetch = globalThis.fetch
  vi.stubGlobal("fetch", (url: string) =>
    url.endsWith("crashes.json")
      ? new Response("", { status: 404 })
      : fetch(url)
  )
  render(<Risk period="final" />)
  expect(await screen.findByText(/crashes.json.*afterwards/)).toBeTruthy()
  expect(await screen.findByText("21 Sep 2026")).toBeTruthy()
  expect(
    await screen.findByRole("button", { name: "On time, +12.4%" })
  ).toBeTruthy()
})
