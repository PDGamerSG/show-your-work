import { readFileSync } from "node:fs"
import { expect, it } from "vitest"
import { marketsOf } from "./markets"
import type { Summary, Trade } from "./types"

const read = <T>(name: string): T =>
  JSON.parse(readFileSync(`public/data/${name}.json`, "utf8"))

it.each(["development", "final"])(
  "adds up to the whole result in %s",
  (period) => {
    const markets = marketsOf(read<Trade[]>(`${period}/trades`))
    const s = read<Summary>(`${period}/summary`)
    const sum = (key: "net" | "trades") =>
      markets.reduce((n, m) => n + m[key], 0)
    expect(markets).toHaveLength(9)
    expect(sum("trades")).toBe(s.trades)
    expect(sum("net")).toBeCloseTo(s.end_balance - s.start_balance, 0)
  }
)

it("puts the best first, and keeps a currency that never traded", () => {
  const trade = { currency: "EUR", net_pnl: -5, opened: "b", closed: "b" }
  const markets = marketsOf([trade as Trade])
  expect(markets.at(-1)!.currency).toBe("EUR")
  expect(markets[0]).toMatchObject({ trades: 0, net: 0, running: [0] })
})
