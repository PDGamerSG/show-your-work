import { readFileSync } from "node:fs"
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import { changeDigit } from "@/lib/receipt"
import { Receipt } from "./receipt"

const SUMMARY = "final/summary.json"
const real = (path: string) =>
  new Uint8Array(readFileSync(`public/data/${path}`))

/** Serves the real files. `other` can answer for one of them in another way. */
const show = (
  other: (path: string) => Response | undefined = () => undefined
) => {
  const fetch = vi.fn(async (url: string) => {
    const path = url.slice(url.indexOf("data/") + 5)
    return other(path) ?? new Response(real(path))
  })
  vi.stubGlobal("fetch", fetch)
  render(<Receipt />)
  return fetch
}
const press = async (name: string) =>
  userEvent.click(await screen.findByRole("button", { name }))
const text = () => screen.getByRole("status").textContent

beforeEach(forgetAll)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("says how much it reads first, then finds that every real file matches", async () => {
  const fetch = show()
  expect(await screen.findByText(/21 files, about 14 MB/)).toBeTruthy()
  expect(screen.getByText(/28 Dec 2026, from 00:54 to 00:56/)).toBeTruthy()
  expect(fetch).toHaveBeenCalledTimes(1) // only the receipt, until the button is pressed
  await press("Check the files")
  expect(await screen.findByText("All 21 files match the receipt")).toBeTruthy()
  expect(fetch).toHaveBeenCalledTimes(22)
})

it("counts the files as it goes", async () => {
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  const receipt = JSON.parse(readFileSync("public/data/receipt.json", "utf8"))
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.endsWith(receipt.files[7].path)) await held
    return new Response(real(url.slice(url.indexOf("data/") + 5)))
  })
  render(<Receipt />)
  await press("Check the files")
  expect(await screen.findByText("7 of 21")).toBeTruthy()
  release()
  expect(await screen.findByText(/^All 21 files/)).toBeTruthy()
})

it("names a file with one changed byte", async () => {
  const bytes = real("final/months.json")
  bytes[100] ^= 1
  show((path) =>
    path === "final/months.json" ? new Response(bytes) : undefined
  )
  await press("Check the files")
  await screen.findByText("1 file of 21 does not match the receipt")
  expect(text()).toContain("final/months.json")
  expect(text()).toContain("0eb43398972c…")
  expect(text()).not.toContain(SUMMARY)
})

it("changes one digit in memory, shows it and fails, then passes again", async () => {
  show()
  await press("Change one digit and check again")
  await screen.findByText("1 file of 21 does not match the receipt")
  expect(text()).toContain("Before0.1244079128927218")
  expect(text()).toContain("After0.1344079128927218")
  expect(text()).toContain("In the receiptfa67b34ca382…")
  expect(text()).toMatch(/Worked out now[0-9a-f]{12}…/)
  await press("Check the files")
  expect(await screen.findByText("All 21 files match the receipt")).toBeTruthy()
})

it("changes exactly one byte of the file, and a 9 becomes a 0", () => {
  const before = real(SUMMARY)
  const [after] = changeDigit(before)
  expect(after).toHaveLength(before.length)
  expect(after.filter((byte, i) => byte !== before[i])).toHaveLength(1)

  const [, change] = changeDigit(
    new TextEncoder().encode('{"total_return":-0.093}')
  )
  expect(change).toEqual({ start: "-0.0", before: "9", after: "0", end: "3" })
})

it("does not call a failed download a match or a mismatch", async () => {
  show((path) =>
    path === "final/trades.json" ? new Response("", { status: 500 }) : undefined
  )
  await press("Check the files")
  await screen.findByText("We could not finish: 20 of 21 files match so far")
  expect(text()).toMatch(/1 file did not download.*final\/trades\.json/)
  expect(text()).not.toContain("does not match")
})

it("says so when the browser cannot work out fingerprints", async () => {
  const fetch = show()
  await screen.findByRole("button", { name: "Check the files" })
  vi.stubGlobal("crypto", {})
  await press("Check the files")
  expect(text()).toMatch(/starts with https.*Nothing was checked/)
  expect(fetch).toHaveBeenCalledTimes(1)
})
