import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import {
  ask,
  deskTitle,
  missedSentences,
  realSentences,
  withFault,
  type Answer,
  type DeskFile,
} from "@/lib/lab-desk"
// The published file, so these tests also hold the words to their numbers.
import file from "../../public/data/lab/desk.json?raw"
import { Desk } from "./lab-desk"

const motion = vi.hoisted(() => ({ still: true }))
vi.mock("motion/react", () => ({ useReducedMotion: () => motion.still }))

const d: DeskFile = JSON.parse(file)

const show = async () => {
  render(<Desk />)
  await screen.findByRole("button", { name: "Send to the desk" })
}
const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }))
const status = () => screen.getByRole("status").textContent

beforeEach(() => {
  forgetAll()
  motion.still = true
  vi.stubGlobal("fetch", async () => new Response(file))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const inShort = (answer: Answer) => ({
  verdicts: answer.steps.map((step) => step.verdict[0]).join(""),
  stopped_by: answer.stoppedBy,
  reason: answer.stoppedBy ? answer.steps.at(-1)?.reason : null,
  alarm: answer.alarm,
})

it("gives the same answers as the Python desk, word for word", () => {
  let compared = 0
  for (const order of d.orders) {
    const { reasons, ...want } = order.want
    const answer = ask(order.ticket, order.desk, d.limits)
    expect(inShort(answer)).toEqual(want)
    expect(answer.steps.map((step) => step.reason)).toEqual(reasons)
    for (const [id, planted] of Object.entries(order.faults)) {
      const { ticket, desk } = withFault(order, id)
      expect(inShort(ask(ticket, desk, d.limits)), id).toEqual(planted.want)
      compared += 1
    }
  }
  for (const { name, ticket, desk, want } of d.edges) {
    expect(inShort(ask(ticket, desk, d.limits)), name).toEqual(want)
    compared += 1
  }
  expect(compared).toBeGreaterThan(60)
  // Every check decides at least one of the cases above.
  const deciding = new Set(
    [
      ...d.edges.map((e) => e.want),
      ...d.orders.flatMap((o) => Object.values(o.faults).map((f) => f.want)),
    ].map((want) => want.stopped_by)
  )
  expect(d.checks.every((check) => deciding.has(check.id))).toBe(true)
})

it("says first that nothing here is real", async () => {
  await show()
  expect(screen.getByText("This is a simulation.")).toBeTruthy()
  expect(
    screen.getByText(/nothing here can place a real order/).textContent
  ).toContain("no broker, no account and no network")
})

it("sends the real order, and then stops it for a moved decimal point", async () => {
  await show()
  expect(status()).toBe("")
  await press("Send to the desk")
  expect(status()).toBe("All 11 checks passed. The order goes out.")

  await press("A moved decimal point")
  expect(status()).toBe("")
  await press("Send to the desk")
  expect(status()).toMatch(/^Stopped at check 5 of 11, the price move\./)
  const checks = within(
    screen.getByRole("list", { name: "The checks, in order" })
  ).getAllByRole("listitem")
  expect(checks).toHaveLength(11)
  expect(checks[3].textContent).toContain("Passed")
  expect(checks[4].textContent).toContain("Stopped")
  expect(checks[5].textContent).toContain("Not reached")
  // The ticket says in words what the fault changed.
  expect(screen.getByText("Price, changed")).toBeTruthy()
})

it("admits a fault that it cannot see", async () => {
  await show()
  await press("A new position on the wrong side")
  await press("Send to the desk")
  expect(status()).toContain("The desk missed this fault.")
})

it("never holds back an exit, and drops a fault that does not fit", async () => {
  await show()
  await press("A new position on the wrong side")
  await press("The largest close")
  const pressed = (name: string) =>
    screen.getByRole("button", { name }).getAttribute("aria-pressed")
  expect(pressed("No fault")).toBe("true")
  expect(
    screen.getByRole("button", { name: "A new position on the wrong side" })
  ).toHaveProperty("disabled", true)
  await press("The day after a bad day")
  await press("Send to the desk")
  expect(status()).toMatch(
    /goes out, because it closes a position.*stop switch is now on/
  )
})

it("runs the checks one after another when motion is allowed", async () => {
  motion.still = false
  await show()
  await press("Send to the desk")
  expect(status()).toBe("")
  expect(await screen.findByText("Passed")).toBeTruthy()
  expect(screen.queryAllByText("Passed").length).toBeLessThan(11)
  expect(
    await screen.findByText(/All 11 checks passed/, {}, { timeout: 4000 })
  ).toBeTruthy()
})

it("shows every planted fault, with the missed ones", async () => {
  await show()
  const rows = within(
    screen.getByRole("table", { name: /each planted fault/ })
  ).getAllByRole("row")
  expect(rows).toHaveLength(1 + d.faults.length)
  expect(deskTitle(d)).toBe(
    "The desk stopped 9 of 14 kinds of fault every time"
  )
  expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(
    deskTitle(d)
  )
  expect(
    screen.getByRole("row", { name: /wrong side ?No check saw it.* missed/ })
  ).toBeTruthy()
  expect(missedSentences(d)[0]).toMatch(
    /ten times too large \(9 of [\d,]+\).*a new position on the wrong side \((\d+) of \1\)/
  )
  expect(missedSentences(d)[1]).toContain("9 of these faults are built")
})

it("reports the real orders, and says so if one is stopped", () => {
  expect(realSentences(d)[0]).toBe(
    "The published system made 1,919 orders in the two periods. The desk stopped none of them."
  )
  expect(realSentences(d)[1]).toContain("weak test")
  const other = structuredClone(d)
  other.real.final.stopped = 2
  other.real.final.by = [{ check: "move", count: 2 }]
  expect(realSentences(other)[0]).toContain(
    "The desk stopped 2: the price move stopped 2."
  )
})

it("refuses a file whose checks are not the page's checks", async () => {
  const other = structuredClone(d)
  other.checks.reverse()
  vi.stubGlobal("fetch", async () => Response.json(other))
  render(<Desk />)
  expect(await screen.findByText(/does not match docs/)).toBeTruthy()
})
