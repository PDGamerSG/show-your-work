import { existsSync } from "node:fs"
import { cleanup, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import App from "./App"
import { CHAPTERS } from "@/lib/chapters"
import { forgetAll } from "@/lib/data"
import { movedTo } from "@/lib/moved"

beforeEach(() => {
  vi.stubGlobal("fetch", async (url: string) =>
    url.endsWith("index.json")
      ? new Response('{"periods":["development","final"],"default":"final"}')
      : new Response("", { status: 404 })
  )
})
afterEach(() => {
  cleanup()
  forgetAll()
  vi.unstubAllGlobals()
})

it("says what this is, and leads to the dashboard and the tour", async () => {
  render(<App />)
  await screen.findByText(/factors vote to BUY/)
  const main = within(screen.getByText(/factors vote to BUY/).closest("div")!)
  expect(
    main
      .getAllByRole("link")
      .map((a) => [a.textContent, a.getAttribute("href")])
  ).toEqual([
    ["Open the dashboard", "dashboard/"],
    ["Take the one-minute tour", "dashboard/#tour"],
    ["Watch the demo (2:25)", "https://youtu.be/0PdsGRZP7GA"],
  ])
})

it("links to files that exist in the repository", async () => {
  render(<App />)
  await screen.findByText(/factors vote to BUY/)
  const files = within(
    screen.getByRole("navigation", { name: "Project files" })
  )
  expect(files.getByRole("link", { name: "AI log" })).toBeTruthy()
  for (const link of files.getAllByRole("link")) {
    const path = link.getAttribute("href")!.split("/blob/main/")[1]
    if (path) expect(existsSync("../" + path), path).toBe(true)
  }
})

it("sends an old link to a section on to the dashboard", () => {
  for (const chapter of CHAPTERS)
    for (const id of [chapter.id, ...chapter.sections.map(([id]) => id)])
      expect(movedTo(`#${id}`)).toBe(`dashboard/#${id}`)
  expect(movedTo("#day=2020-02-19-JPY&period=final")).toBe(
    "dashboard/#day=2020-02-19-JPY&period=final"
  )
  for (const other of ["", "#", "#home", "#nonsense"])
    expect(movedTo(other)).toBeNull()
})
