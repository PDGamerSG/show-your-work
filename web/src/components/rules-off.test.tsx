/// <reference types="node" />
import { readFileSync } from "node:fs"
import { cleanup, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll, load } from "@/lib/data"
import { Noticing } from "./noticing"
import { RulesOff } from "./rules-off"

const published = (url: string) =>
  readFileSync("public/" + url.slice(url.indexOf("data/")), "utf8")

beforeEach(() => {
  forgetAll()
  vi.stubGlobal("fetch", async (url: string) => new Response(published(url)))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("shows each rule that acted, and names the ones these years did not test", async () => {
  render(<RulesOff period="final" />)
  const table = within(
    await screen.findByRole("table", { name: /one risk rule switched off/ })
  )
  expect(
    table.getByRole("row", { name: "Nothing: our system +12.4% 5.7% 0.75%" })
  ).toBeTruthy()
  expect(
    table.getByRole("row", {
      name: /^The stop.*Acted 10 times \+13.1% 4.9% 0.98%$/,
    })
  ).toBeTruthy()
  expect(table.queryByText(/Stop for good/)).toBeNull()
  expect(screen.getByText("Stop for good after a 20% fall")).toBeTruthy()
  expect(screen.getByRole("heading").textContent).toBe(
    "5 of our 11 risk rules changed something"
  )
})

it("says what the stop cost and what it bought, in both periods", async () => {
  const view = render(<RulesOff period="final" />)
  expect(
    await screen.findByText(
      /The stop cost us money.*keep the worst trade smaller/
    )
  ).toBeTruthy()
  view.rerender(<RulesOff period="development" />)
  expect(
    await screen.findByText(/−4.9% without it and −7.3% with it/)
  ).toBeTruthy()
  expect(screen.getByText(/from 11.1% to 16.5%/)).toBeTruthy()
})

it("says what a test this long can find, and what it cannot", async () => {
  render(<Noticing />)
  expect(
    await screen.findByText(/our target of 3.96% a year.*almost every time/)
  ).toBeTruthy()
  expect(
    screen.getByText(/1% a year would be noticed only about 2 times in 10/)
  ).toBeTruthy()
  expect(screen.getByRole("row", { name: "2% 79.3% 68.4%" })).toBeTruthy()
})

it("rejects a rule it does not know", async () => {
  vi.stubGlobal("fetch", async () => {
    const page = JSON.parse(published("data/final/rules_off.json"))
    page.rows[0].rule = "magic"
    return Response.json(page)
  })
  await expect(load.rulesOff("final")).rejects.toMatchObject({ kind: "broken" })
})
