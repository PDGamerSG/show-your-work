import { existsSync, readFileSync } from "node:fs"
import { cleanup, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { TOOLS } from "@/dashboard/views"
import { CHAPTERS } from "@/lib/chapters"
import { forgetAll } from "@/lib/data"
import { count } from "@/lib/format"
import type { Factor, Summary } from "@/lib/types"
import { Features } from "./features"

const read = <T,>(name: string): T =>
  JSON.parse(readFileSync(`public/data/${name}.json`, "utf8"))

beforeEach(() => {
  forgetAll()
  vi.stubGlobal(
    "fetch",
    async (url: string) =>
      new Response(
        readFileSync(`public/${url.slice(url.indexOf("data/"))}`, "utf8")
      )
  )
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("shows every tool and every section of the dashboard, with a way in", () => {
  render(<Features periods={["development", "final"]} />)
  const links = screen.getAllByRole("link").map((a) => a.getAttribute("href"))
  for (const v of TOOLS) expect(links).toContain(`dashboard/#/${v.id}`)
  for (const c of CHAPTERS)
    for (const id of [c.id, ...c.sections.map(([id]) => id)])
      expect(links).toContain(`dashboard/#${id}`)
  for (const picture of screen.getAllByRole("img"))
    expect(existsSync("public/" + picture.getAttribute("src"))).toBe(true)
})

it("counts its four facts from the saved files", async () => {
  render(<Features periods={["development", "final"]} />)
  const [practice, final] = ["development", "final"].map((p) =>
    read<Summary>(`${p}/summary`)
  )
  const fact = async (name: RegExp) =>
    within((await screen.findByText(name)).parentElement!)
  await (
    await fact(/^trades/)
  ).findByText(count(practice.trades + final.trades))
  await (
    await fact(/^fakes/)
  ).findByText(count(read<Factor[]>("final/factors")[0].fakes))
  const years =
    Number(final.end.slice(0, 4)) - Number(practice.start.slice(0, 4)) + 1
  await (await fact(/^years/)).findByText(String(years))
})
