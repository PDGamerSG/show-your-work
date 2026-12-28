import { readFileSync } from "node:fs"
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { Markets } from "@/components/home/markets"
import { forgetAll } from "@/lib/data"
import { signedMoney } from "@/lib/format"
import { marketsOf } from "@/lib/markets"
import type { Days, Trade } from "@/lib/types"

const read = <T,>(name: string): T =>
  JSON.parse(readFileSync(`public/data/final/${name}.json`, "utf8"))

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

it("shows what each currency made, and opens a real day for it", async () => {
  render(<Markets period="final" />)
  const links = await screen.findAllByRole("link")
  const markets = marketsOf(read<Trade[]>("trades"))
  const { dates } = read<Days>("days")
  expect(links).toHaveLength(9)
  markets.forEach((m, i) => {
    expect(links[i].textContent).toContain(m.name)
    expect(links[i].textContent).toContain(signedMoney(m.net))
    expect(links[i].getAttribute("href")).toBe(
      `#day=${m.last}-${m.currency}&period=final`
    )
    expect(dates).toContain(m.last)
  })
})
