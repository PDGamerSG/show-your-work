import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import trades from "../../public/data/final/trades.json?raw"
import file from "../../public/data/your_trade.json?raw"
import { forgetAll } from "@/lib/data"
import { YourOwnTrade } from "./your-trade"

const said = () => screen.getByRole("status").textContent ?? ""
const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }))

beforeEach(async () => {
  forgetAll()
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
  vi.stubGlobal(
    "fetch",
    async (url: string) =>
      new Response(url.endsWith("your_trade.json") ? file : trades)
  )
  render(<YourOwnTrade period="final" />)
  await screen.findByRole("status")
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("opens on a jump that loses more than planned, and says why", () => {
  expect(said()).toMatch(/^You lost \$/)
  expect(said()).toContain("past the stop line")
  expect(said()).toContain("times the plan")
})

it("tells each ready-made path apart", async () => {
  await press("It goes our way")
  expect(said()).toMatch(/^You made \$/)
  await press("It dips, then comes back")
  expect(said()).toContain("came back without us")
})

it("leaves when the votes stop agreeing", async () => {
  await press("It goes our way")
  await press("Stop agreeing on day 10")
  expect(said()).toContain("On day 10 the votes no longer agreed")
  expect(said()).toContain("on day 11")
})

it("sizes the franc smaller, because it is prepared for a bigger jump", async () => {
  await press("Calm")
  expect(screen.getByText(/8% jump/).textContent).toContain("2%")
  await press("Swiss franc")
  expect(screen.getByText(/17% jump/).className).toContain("font-bold")
})

it("can be used without drawing", () => {
  const before = said()
  fireEvent.change(screen.getByRole("slider", { name: "Day to change" }), {
    target: { value: "3" },
  })
  fireEvent.change(
    screen.getByRole("slider", { name: "Price change on day 3" }),
    { target: { value: "-0.05" } }
  )
  expect(said()).not.toBe(before)
  expect(said()).toContain("On day 3 the price was past the stop line")
})

it("puts the price back when a touch turns into a scroll", () => {
  const paper = screen.getByTestId("paper")
  paper.setPointerCapture = () => {}
  paper.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 200, height: 100 }) as DOMRect
  const before = said()
  fireEvent.pointerDown(paper, { clientX: 20, clientY: 90 })
  expect(said()).not.toBe(before)
  fireEvent.pointerCancel(paper)
  expect(said()).toBe(before)
  fireEvent.pointerDown(paper, { button: 2, clientX: 20, clientY: 90 })
  expect(said()).toBe(before)
})

it("follows a finger across the paper", () => {
  const paper = screen.getByTestId("paper")
  paper.setPointerCapture = () => {}
  paper.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 200, height: 100 }) as DOMRect
  // The top edge is a rise, so a held buy ends in profit.
  fireEvent.pointerDown(paper, { clientX: 10, clientY: 50 })
  fireEvent.pointerMove(paper, { clientX: 200, clientY: 0 })
  fireEvent.pointerUp(paper)
  expect(said()).toMatch(/^You made \$/)
})

it("sets the real trades beside the made-up one", async () => {
  expect(
    (await screen.findByText(/lost more than we planned/)).textContent
  ).toContain("9 of 382")
})
