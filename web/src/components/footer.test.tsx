import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, expect, it } from "vitest"
import type { Index, Period } from "@/lib/types"
import receipt from "../../../final_receipt.json"
import { Footer, OPENED } from "./footer"

const show = (periods: Period[]) => {
  const index: Index = {
    periods,
    default: periods[0],
    commit: "",
    rules_sha256: "",
    data_sha256: "",
  }
  render(<Footer index={index} period={periods[0]} onPeriod={() => {}} />)
}
afterEach(cleanup)

it("gives the day in the receipt, and the receipt has one run", () => {
  expect(receipt.runs).toHaveLength(1)
  const inIndia = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  })
  expect(inIndia.format(new Date(receipt.runs[0].started))).toBe(OPENED)
})

it("says the final years were opened, and calls the first years practice", () => {
  show(["development", "final"])
  expect(screen.getByText(/They were opened once, on 28 Dec 2026/)).toBeTruthy()
  expect(screen.getByRole("button", { name: "Practice" })).toBeTruthy()
  expect(document.body.textContent).not.toMatch(/development|stay locked/i)
})
