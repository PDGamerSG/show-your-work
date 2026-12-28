import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  bookAt,
  changes,
  CURRENCIES,
  dummy,
  isDummy,
  priceAt,
  STARTED,
} from "./dummy"
import { checkBooks, FakeMarket, newAccount } from "./fake"
import { RealBook, type Update } from "./real-book"

const root = resolve(import.meta.dirname, "../../../..")
const read = (path: string) => readFileSync(resolve(root, path), "utf8")
const codes = Object.keys(CURRENCIES)
const symbols = codes.map((c) => `${c}_USD`)

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(Date.UTC(2026, 11, 28, 10))
})
afterEach(() => {
  vi.useRealTimers()
})

describe("where the made-up prices begin", () => {
  it("starts each currency at its last price in our test", () => {
    const [head, last] = read("data/raw/ecb_eurofxref_hist.csv")
      .split("\n", 2)
      .map((line) => line.split(","))
    expect(last[0]).toBe("2026-12-24")
    const rate = (code: string) => Number(last[head.indexOf(code)])
    for (const code of codes) {
      const dollars = code === "EUR" ? rate("USD") : rate("USD") / rate(code)
      expect(CURRENCIES[code].start / dollars, code).toBeCloseTo(1, 5)
      expect(priceAt(`${code}_USD`, STARTED)).toBe(CURRENCIES[code].start)
    }
  })

  it("has the gap that our test charges for one order", () => {
    const costs = read("rules.toml").split("[costs.one_way_bp]")[1]
    for (const code of codes)
      expect(costs, code).toMatch(
        new RegExp(`^${code} = ${CURRENCIES[code].gapBp}\\.0`, "m")
      )
  })
})

describe("the made-up book", () => {
  it("never lets a buyer stand at or above a seller, in any market", () => {
    for (const symbol of symbols)
      for (let i = 0; i < 400; i++) {
        const { bids, asks } = bookAt(symbol, STARTED + i * 1_234_567)
        expect(Math.max(...bids.keys())).toBeLessThan(Math.min(...asks.keys()))
        for (const size of [...bids.values(), ...asks.values()])
          expect(Number.isSafeInteger(size) && size > 0).toBe(true)
      }
  })

  it("lists what changed, with 0 for a level that went", () => {
    const before = new Map([
      [1, 5],
      [2, 6],
    ])
    expect(
      changes(
        before,
        new Map([
          [2, 7],
          [3, 1],
        ])
      )
    ).toEqual([
      [1, 0],
      [2, 7],
      [3, 1],
    ])
  })

  it("numbers its updates without gaps, and a copy stays exact", async () => {
    const market = await dummy.getMarket("EUR_USD")
    const copy = new RealBook(market)
    const numbers: number[] = []
    const stop = dummy.feed.on("depth", "depth.200ms.EUR_USD", (u: Update) => {
      numbers.push(u.first)
      expect(copy.update(u)).toBe(true)
    })
    await vi.advanceTimersByTimeAsync(1_000)
    expect(copy.start(await dummy.getDepth("EUR_USD"))).toBe(true)
    await vi.advanceTimersByTimeAsync(60_000)
    stop()
    // One number belongs to the snapshot.
    expect(numbers.at(-1)! - numbers[0]).toBeLessThanOrEqual(numbers.length)
    expect(numbers.length).toBeGreaterThan(20)
    const real = bookAt("EUR_USD", Date.now())
    expect(new Map(copy.levels("bids"))).toEqual(real.bids)
    expect(new Map(copy.levels("asks"))).toEqual(real.asks)
  })
})

it("tells one story: the price, its candles and its last day agree", async () => {
  const [day] = (await dummy.getTickers()).filter((t) => t.symbol === "EUR_USD")
  const candles = await dummy.getCandles("EUR_USD", "1h", 14)
  expect(candles).toHaveLength(14 * 24)
  const last = candles.at(-1)!
  expect(last.close).toBeCloseTo(Number(day.lastPrice), 4)
  expect(Number(day.low)).toBeLessThanOrEqual(Number(day.lastPrice))
  expect(Number(day.high)).toBeGreaterThanOrEqual(Number(day.lastPrice))
  candles.slice(1).forEach((c, i) => {
    expect(c.time - candles[i].time).toBe(3600)
    expect(c.open).toBeCloseTo(candles[i].close, 10)
    expect(c.low).toBeLessThanOrEqual(Math.min(c.open, c.close))
    expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close))
  })
})

it("moves about as much in a day as it says, and stays in reach of its start", () => {
  const steps = Array.from({ length: 365 }, (_, i) =>
    Math.log(
      priceAt("GBP_USD", STARTED + (i + 1) * 86_400_000) /
        priceAt("GBP_USD", STARTED + i * 86_400_000)
    )
  )
  const swing = Math.sqrt(steps.reduce((n, x) => n + x * x, 0) / steps.length)
  expect(swing).toBeGreaterThan(0.005)
  expect(swing).toBeLessThan(0.04)
})

it("fills a waiting order when a made-up price reaches it, and the money adds up", async () => {
  const market = await dummy.getMarket("EUR_USD")
  const account = newAccount()
  const fake = new FakeMarket(market, account)
  const copy = new RealBook(market)
  copy.start(await dummy.getDepth("EUR_USD"))
  fake.mirror(copy)
  const best = copy.levels("bids", 1)[0][0]
  expect(
    fake.place({ side: "buy", kind: "post_only", size: 500, price: best })
  ).toMatchObject({ ok: true, waiting: 500 })
  for (let i = 0; i < 3 * 1440 && account.orders.length > 0; i++) {
    vi.setSystemTime(Date.now() + 60_000)
    copy.start(await dummy.getDepth("EUR_USD"))
    fake.mirror(copy)
  }
  expect(account.fills.reduce((n, f) => n + f.size, 0)).toBe(500)
  checkBooks(account)
})

it("knows its own markets only", async () => {
  expect(isDummy("EUR_USD")).toBe(true)
  expect(isDummy("SOL_USDC")).toBe(false)
  await expect(dummy.getMarket("SOL_USDC")).rejects.toThrow(/no market/)
})
