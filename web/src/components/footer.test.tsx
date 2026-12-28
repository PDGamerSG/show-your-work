import { existsSync } from "node:fs"
import { cleanup, render, screen, within } from "@testing-library/react"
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

it("links to the repository and its three published documents", () => {
  show(["development", "final"])
  const nav = screen.getByRole("navigation", { name: "Project files" })
  const [code, ...files] = within(nav).getAllByRole(
    "link"
  ) as HTMLAnchorElement[]
  expect(code.href).toBe("https://github.com/PDGamerSG/trademaster")
  expect(files).toHaveLength(3)
  expect(files.map((link) => link.textContent)).toEqual([
    expect.stringMatching(/ log$/),
    "Final report",
    "One-page summary",
  ])
  for (const link of files) {
    const path = link.href.split(code.href + "/blob/main/")[1]
    expect(existsSync("../" + path)).toBe(true)
  }
})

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
  expect(
    screen.getByText(/The final test ran once, on 28 Dec 2026/)
  ).toBeTruthy()
  expect(screen.getByRole("button", { name: "Practice" })).toBeTruthy()
  expect(document.body.textContent).not.toMatch(/development|stay locked/i)
})
