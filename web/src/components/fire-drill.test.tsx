/// <reference types="node" />
import { readFileSync } from "node:fs"
import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll, load } from "@/lib/data"
import { FireDrill } from "./fire-drill"
import { SameMoney } from "./same-money"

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

const table = (name: RegExp) => within(screen.getByRole("table", { name }))

it("shows the fall and the lost return together for the picked bet size", async () => {
  const user = userEvent.setup()
  render(<FireDrill period="final" />)
  // It opens on the smallest bets that set off the pause.
  const four = await screen.findByRole("button", { name: "4 times" })
  expect(four.getAttribute("aria-pressed")).toBe("true")
  expect(screen.getByText(/is not our system/)).toBeTruthy()

  await user.click(screen.getByRole("button", { name: "8 times" }))
  const runs = table(/Largest fall and total return with bets 8 times ours/)
  expect(
    runs.getByRole("row", { name: "With the limits 20.5% +1.6%" })
  ).toBeTruthy()
  expect(
    runs.getByRole("row", { name: "Without them 40.1% +107.5%" })
  ).toBeTruthy()
  expect(screen.getByRole("status").textContent).toMatch(
    /That safety had a price.*stopped trading for good on 1 Oct 2025/
  )
})

it("says when nothing fired, and when our own bets made no difference", async () => {
  const user = userEvent.setup()
  render(<FireDrill period="final" />)
  await user.click(await screen.findByRole("button", { name: "Ours" }))
  expect(screen.getByRole("status").textContent).toBe(
    "With our own bets, the largest fall was 5.7%, with or without the limits. They made no difference."
  )
  const limits = table(/When each loss limit fired with our own bets/)
  expect(
    limits.getByRole("row", { name: /Down 1.5%.*4 Apr 2025/ })
  ).toBeTruthy()
  expect(limits.getAllByText("Never")).toHaveLength(4)
})

it("starts again on its own first pause when the years change", async () => {
  const view = render(<FireDrill period="final" />)
  await screen.findByRole("button", { name: "4 times" })
  view.rerender(<FireDrill period="development" />)
  expect(await screen.findByText("25 Jun 2007, closed 12.1% down")).toBeTruthy()
  expect(
    screen.getByRole("button", { name: "2 times" }).getAttribute("aria-pressed")
  ).toBe("true")
  expect(screen.getByRole("status").textContent).toContain(
    "The limits also lost less money"
  )
})

it("compares both periods with the same amount invested", async () => {
  const summary = JSON.parse(published("data/final/summary.json"))
  render(<SameMoney period="final" summary={summary} />)
  expect(
    await screen.findByText(
      /In practice our system ended below all three.*In the final test it ended above all three/
    )
  ).toBeTruthy()
  expect(screen.getByText(/held 2.0 times as much/)).toBeTruthy()
  expect(
    screen.getByRole("row", { name: /This system.*−7.3% \+12.4%/ })
  ).toBeTruthy()
  expect(await screen.findByText(/Our 999 fakes/)).toBeTruthy()
})

it("rejects a bet size with missing months, and names the command for a missing file", async () => {
  vi.stubGlobal("fetch", async () => {
    const drill = JSON.parse(published("data/final/fire_drill.json"))
    drill.sizes[2].without.path.pop()
    return Response.json(drill)
  })
  await expect(load.fireDrill("final")).rejects.toMatchObject({
    kind: "broken",
  })
  vi.stubGlobal("fetch", async () => new Response("", { status: 404 }))
  await expect(load.sameMoney("final")).rejects.toThrow(/Run "afterwards"/)
})
