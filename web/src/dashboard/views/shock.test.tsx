import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import practiceHalf from "../../../public/data/lab/shock/development.json?raw"
import finalHalf from "../../../public/data/lab/shock/final.json?raw"
import { joined } from "../joined"
import { forgetAll } from "@/lib/data"
import { date, signedMoney, signedPercent } from "@/lib/format"
import type { Period } from "@/lib/types"
import type { ShockFile } from "../shock/data"
import { after, unpack } from "../shock/sums"
import View from "./shock"

const text = joined(practiceHalf, finalHalf)

const file: ShockFile = JSON.parse(text)
const days = unpack(file, "final")
const { picks } = file.periods.final
const none = file.currencies.map(() => 0)

/** The view with an address of its own, written beside it. */
function Page({ start, period }: { start: string; period: Period }) {
  const [query, setQuery] = useState(start)
  return (
    <>
      <output data-testid="address">{query}</output>
      <View
        period={period}
        params={new URLSearchParams(query)}
        setParams={(changes) =>
          setQuery((now) => {
            const next = new URLSearchParams(now)
            for (const [key, value] of Object.entries(changes))
              if (value === null) next.delete(key)
              else next.set(key, value)
            return next.toString()
          })
        }
      />
    </>
  )
}
const address = () => screen.getByTestId("address").textContent!

async function open(start = "", period: Period = "final") {
  vi.stubGlobal("fetch", async () => new Response(text))
  render(<Page start={start} period={period} />)
  await screen.findByRole("heading", { name: "Move the prices" })
}
const press = (name: string | RegExp) =>
  userEvent.click(screen.getByRole("button", { name }))
const region = (name: string) => within(screen.getByRole("region", { name }))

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

it("opens on the most dollars and the largest real day against them", async () => {
  await open()
  const day = days[picks.dollars]
  const real = file.shocks.find((s) => s.id === "usd-down-1")!
  const [first, second] = after(day, real.moves, real.moves, file.limits)
  const damage = screen.getByRole("region", { name: "The damage" }).textContent
  expect(damage).toContain(signedMoney(first.total))
  expect(damage).toContain(signedMoney(second.balance - day.balance))
  expect(first.total).toBeLessThan(0)
})

it("says that a stop does not promise a price", async () => {
  await open()
  const said = screen.getAllByText("A stop does not promise a price.")
  expect(said[0].parentElement!.textContent).toMatch(
    /see a stop at one fixing and fill it at the next/
  )
})

it("takes a typed dollar move, and one currency on its own after it", async () => {
  await open()
  const dollar = screen.getByLabelText("The dollar, move in percent")
  await userEvent.clear(dollar)
  await userEvent.type(dollar, "2")
  expect(new URLSearchParams(address()).get("usd")).toBe("2")

  const euro = screen.getByLabelText("Euro, move in percent")
  await userEvent.clear(euro)
  await userEvent.type(euro, "−5")
  const params = new URLSearchParams(address())
  expect([params.get("usd"), params.get("EUR")]).toEqual(["2", "-5"])

  const moves = none.map((_, j) => (j ? -0.02 : -0.05))
  const day = days[picks.dollars]
  const [first] = after(day, moves, moves, file.limits)
  expect(
    region("The damage").getByText(signedMoney(first.total), { exact: false })
  ).toBeTruthy()
})

it("shows the published loss when every jump comes at once", async () => {
  await open(`day=${days[picks.jumps].date}&shock=jumps`)
  const day = days[picks.jumps]
  const loss = day.weight.reduce(
    (sum, w, j) => sum - Math.abs(w) * file.gaps[j],
    0
  )
  expect(loss).toBeLessThan(-0.12)
  expect(
    screen.getByRole("region", { name: "The damage" }).textContent
  ).toContain(signedPercent(loss, 2))
  expect(
    region("What the rules do next").getAllByText(/^Close every position/)
  ).toHaveLength(1)
})

it("stays at the first loss when the prices stay there", async () => {
  await open()
  await press("Stay there")
  expect(address()).toContain("next=none")
  const real = file.shocks.find((s) => s.id === "usd-down-1")!
  const [first] = after(days[picks.dollars], real.moves, none, file.limits)
  expect(
    region("The damage").getAllByText(signedMoney(first.total), {
      exact: false,
    })
  ).toHaveLength(2)
})

it("reaches a limit exactly when asked to try it", async () => {
  await open()
  await press("Try the move for the 12% fall")
  const row = screen.getByRole("row", { name: /from the high: 12%/ })
  expect(within(row).getAllByRole("cell")[0].textContent).toBe(
    "Reached, −12.0%"
  )
  const next = screen.getByRole("row", { name: /from the high: 20%/ })
  expect(within(next).getAllByRole("cell")[0].textContent).toBe("−12.0%")
})

it("goes to the worst day and to a typed date", async () => {
  await open("usd=5")
  await press("Go to the worst day")
  const at = days.findIndex((d) => address().includes(d.date))
  const costOf = (day: (typeof days)[number]) =>
    -0.05 * day.weight.reduce((sum, w) => sum + w, 0)
  expect(costOf(days[at])).toBeCloseTo(Math.min(...days.map(costOf)), 10)

  const field = screen.getByLabelText("Positions held on")
  fireEvent.change(field, { target: { value: "2020-08-02" } }) // a Sunday
  expect(address()).toContain("day=2020-07-31")
  await press("Day after")
  expect(address()).toContain("day=2020-08-03")
})

it("never says that a move cannot happen", async () => {
  await open("usd=45")
  const words = document.body.textContent!
  expect(words).toContain("None of 7,164 days since 1999")
  expect(words).not.toMatch(/impossible|cannot happen|can never/)
})

it("shows a day with no positions, and prices that do not move", async () => {
  const empty = days.find((d) => !d.weight.some(Boolean))!
  await open(`day=${empty.date}&usd=0`)
  expect(screen.getAllByText("No move")).toHaveLength(10)
  expect(screen.getByText(/No day of these years/)).toBeTruthy()
  expect(
    region("How large must a dollar move be?").getAllByText(
      /No position is open/
    )
  ).toHaveLength(3)
})

it("opens practice, and any address", async () => {
  await open("day=nonsense&shock=what&EUR=abc&next=9", "development")
  const { dates, picks: practice } = file.periods.development
  const field = screen.getByLabelText<HTMLInputElement>("Positions held on")
  expect(field.value).toBe(dates[practice.dollars])
  expect(
    screen.getByText(new RegExp(date(dates[practice.dollars]))).textContent
  ).toContain("The worst day")
})

it("says what is wrong when the file is not right", async () => {
  vi.stubGlobal("fetch", async () => new Response('{"label": ""}'))
  render(<Page start="" period="final" />)
  expect(await screen.findByText(/does not match docs/)).toBeTruthy()
})
