import { readFileSync } from "node:fs"
import { cleanup, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { FakesBeaten } from "@/components/fakes-beaten"
import { forgetAll } from "@/lib/data"
import { count } from "@/lib/format"
import type { Factor, Period } from "@/lib/types"

const read = <T,>(name: string): T =>
  JSON.parse(readFileSync(`public/data/${name}.json`, "utf8"))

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

const periods: Period[] = ["development", "final"]

it.each(periods)(
  "gives each factor its own count and verdict, in %s",
  async (p) => {
    render(<FakesBeaten period={p} />)
    const rows = await screen.findAllByRole("listitem")
    const factors = read<Factor[]>(`${p}/factors`)
    expect(rows).toHaveLength(factors.length)
    factors.forEach((f, i) => {
      const row = within(rows[i])
      expect(row.getByText(f.name)).toBeTruthy()
      expect(
        row.getByText(`${count(f.fakes_beaten)} of ${count(f.fakes)}`)
      ).toBeTruthy()
      expect(row.getByText(f.verdict)).toBeTruthy()
    })
  }
)
