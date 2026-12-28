import { cleanup, render, screen } from "@testing-library/react"
import { act } from "react"
import { afterEach, beforeEach, expect, it } from "vitest"
import { hrefOf, readRoute, useRoute } from "./route"
import { VIEWS } from "./views"

beforeEach(() => window.history.replaceState(null, "", "#"))
afterEach(cleanup)

it("reads the view, the years and the settings from the address", () => {
  const { view, period, params } = readRoute(
    "#/trades?period=development&currency=EUR"
  )
  expect([view.id, period, params.toString()]).toEqual([
    "trades",
    "development",
    "currency=EUR",
  ])
})

it("opens the overview of the final test for an address it does not know", () => {
  const { view, period } = readRoute("#/nonsense?period=next-year")
  expect([view.id, period]).toEqual(["overview", "final"])
})

it("writes an address that reads back the same", () => {
  for (const v of VIEWS) {
    const { view, period, params } = readRoute(
      hrefOf(v.id, "development", { day: "2008-10-08" })
    )
    expect([view, period, params.get("day")]).toEqual([
      v,
      "development",
      "2008-10-08",
    ])
  }
})

function Probe() {
  const { params, setParams } = useRoute()
  return (
    <button
      onClick={() => {
        setParams({ a: "1" })
        setParams({ b: "2", a: null })
      }}
    >
      {params.toString() || "empty"}
    </button>
  )
}

it("keeps both of two changes made at once", () => {
  render(<Probe />)
  act(() => screen.getByRole("button").click())
  expect(screen.getByRole("button").textContent).toBe("b=2")
})
