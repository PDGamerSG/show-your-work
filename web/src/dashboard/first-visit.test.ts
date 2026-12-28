import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { welcome } from "./first-visit"

const openAt = (address: string) => {
  window.history.replaceState(null, "", address)
  welcome()
  return window.location.hash
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

it("opens the guide the first time, and the overview after that", () => {
  expect(openAt("/dashboard/")).toBe("#/guide")
  expect(openAt("/dashboard/")).toBe("")
  expect(openAt("/dashboard/")).toBe("")
})

it("leaves a link to one place alone, and still greets that visitor later", () => {
  expect(openAt("/dashboard/#tuning")).toBe("#tuning")
  expect(openAt("/dashboard/#tour")).toBe("#tour")
  expect(openAt("/dashboard/")).toBe("#/guide")
})

it("opens the overview where nothing can be remembered", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("Storage is switched off")
  })
  expect(openAt("/dashboard/")).toBe("")
})
