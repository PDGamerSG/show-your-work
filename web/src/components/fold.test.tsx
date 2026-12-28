import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { Fold } from "./fold"

const screenIs = (phone: boolean) =>
  vi.stubGlobal("matchMedia", () => ({
    matches: phone,
    addEventListener() {},
    removeEventListener() {},
  }))
const show = () =>
  render(
    <Fold title="Show every month">
      <p>January</p>
    </Fold>
  )

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("hides long detail behind its title on a phone", () => {
  screenIs(true)
  show()
  const details = screen.getByText("Show every month").closest("details")
  expect(details?.open).toBe(false)
  expect(details?.textContent).toContain("January")
})

it("shows it at once on a wide screen", () => {
  screenIs(false)
  show()
  expect(screen.getByText("January").closest("details")).toBeNull()
  expect(screen.queryByText("Show every month")).toBeNull()
})
