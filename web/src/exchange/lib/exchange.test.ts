import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import {
  checkBooks,
  FakeMarket,
  FEES,
  newAccount,
  readAccount,
  START_MONEY,
  type Account,
} from "./fake"
import { MICRO, type Market } from "./market"
import { RealBook, type Snapshot, type Update } from "./real-book"

const sample = JSON.parse(
  readFileSync("src/exchange/lib/feed.sample.json", "utf8")
) as { start: Snapshot; updates: Update[]; end: Snapshot }
const btc: Market = {
  symbol: "BTC_USDC",
  base: "BTC",
  quote: "USDC",
  priceDigits: 1,
  sizeDigits: 5,
}
const sol: Market = {
  symbol: "SOL_USDC",
  base: "SOL",
  quote: "USDC",
  priceDigits: 2,
  sizeDigits: 2,
}

describe("the copy of the real book", () => {
  it("ends up the same as the exchange's own copy, on 40 recorded seconds", () => {
    const book = new RealBook(btc)
    const early = sample.updates.filter((u) => u.first <= sample.start.last)
    early.forEach((u) => book.update(u))
    expect(book.start(sample.start)).toBe(true)
    for (const u of sample.updates)
      if (u.last <= sample.end.last) expect(book.update(u)).toBe(true)
    const theirs = new RealBook(btc)
    theirs.start(sample.end)
    expect(book.levels("bids")).toEqual(theirs.levels("bids"))
    expect(book.levels("asks")).toEqual(theirs.levels("asks"))
    expect(book.levels("bids")[0][0]).toBeLessThan(book.levels("asks")[0][0])
  })

  it("notices a missed update, and a snapshot that is too old", () => {
    const book = new RealBook(btc)
    book.start(sample.start)
    const later = sample.updates.filter((u) => u.first > sample.start.last + 1)
    expect(book.update(later[3])).toBe(false)
    expect(book.ready).toBe(false)
    expect(book.start(sample.start)).toBe(false)
    expect(book.start(sample.end)).toBe(true)
  })

  it("keeps 48160 and 48160.0 as one price, and skips nonsense", () => {
    const book = new RealBook(btc)
    book.start({
      last: 1,
      bids: [
        ["48160", "1"],
        ["x", "1"],
      ],
      asks: [],
    })
    book.update({ first: 2, last: 2, bids: [["48160.0", "0"]], asks: [] })
    expect(book.levels("bids")).toEqual([])
  })
})

type Side = [number, number][]
const real = (bids: Side, asks: Side) => {
  const book = new RealBook(sol)
  bids.forEach(([p, s]) => book.bids.set(p, s))
  asks.forEach(([p, s]) => book.asks.set(p, s))
  return book
}
const setUp = (bids: Side, asks: Side, account = newAccount()) => {
  const market = new FakeMarket(sol, account, () => 0)
  market.mirror(real(bids, asks))
  return { account, market }
}

describe("fake trading", () => {
  it("buys at the real prices, level by level, and charges the taker fee", () => {
    const { account, market } = setUp(
      [[5800, 1000]],
      [
        [5900, 300],
        [6000, 1000],
      ]
    )
    const outcome = market.place({
      side: "buy",
      kind: "market",
      size: 500,
      price: null,
    })
    // 3 at $59 and 2 at $60.
    expect(outcome).toEqual({
      ok: true,
      filled: 500,
      value: 297 * MICRO,
      waiting: 0,
    })
    expect(account.coins.SOL_USDC).toBe(500)
    expect(account.cash).toBe(
      START_MONEY - 297 * MICRO - (297 * MICRO * FEES.taker) / 10_000
    )
    checkBooks(account)
  })

  it("leaves a hole where the visitor bought, until the real level goes", () => {
    const asks: Side = [
      [5900, 300],
      [6000, 1000],
    ]
    const { market } = setUp([[5800, 1000]], asks)
    market.place({ side: "buy", kind: "market", size: 200, price: null })
    market.mirror(real([[5800, 1000]], asks))
    expect(market.depth("sell")[0]).toEqual({ price: 5900, size: 100, mine: 0 })
    market.mirror(real([[5800, 1000]], [[6000, 1000]]))
    market.mirror(real([[5800, 1000]], asks))
    expect(market.depth("sell")[0].size).toBe(300)
  })

  it("fills a waiting order only when a real price reaches it, at the visitor's price", () => {
    const { account, market } = setUp([[5800, 1000]], [[5900, 300]])
    market.place({ side: "buy", kind: "limit", size: 100, price: 5850 })
    market.mirror(real([[5850, 1000]], [[5851, 300]]))
    expect(account.fills).toHaveLength(0)
    market.mirror(real([[5830, 1000]], [[5840, 40]]))
    expect(account.fills.map((f) => [f.price, f.size, f.role])).toEqual([
      [5850, 40, "maker"],
    ])
    // The same 40 are not sold to the visitor again and again.
    market.mirror(real([[5830, 1000]], [[5840, 40]]))
    expect(account.orders[0].left).toBe(60)
    market.mirror(real([[5830, 1000]], [[5840, 100]]))
    expect(account.orders).toHaveLength(0)
    checkBooks(account)
  })

  it("gives back what a cancelled order set aside", () => {
    const { account, market } = setUp([[5800, 1000]], [[5900, 300]])
    const placed = market.place({
      side: "buy",
      kind: "limit",
      size: 1000,
      price: 5700,
    })
    expect(placed).toMatchObject({ ok: true, waiting: 1000 })
    expect(account.cash).toBeLessThan(START_MONEY)
    market.cancel(account.orders[0].id)
    expect(account.cash).toBe(START_MONEY)
  })

  it.each([
    ["more money than there is", "buy", "limit", 1_000_000, 5900],
    ["coins that are not there", "sell", "limit", 1, 5900],
    ["a waiting order that would trade", "buy", "post_only", 100, 5900],
    ["all or nothing without enough", "buy", "fok", 400, 5900],
    ["no amount", "buy", "limit", 0, 5900],
    ["half a lot", "buy", "limit", 1.5, 5900],
    ["no price", "buy", "limit", 100, Number.NaN],
  ] as const)(
    "refuses %s, and changes nothing",
    (_, side, kind, size, price) => {
      const { account, market } = setUp([[5800, 1000]], [[5900, 300]])
      expect(market.place({ side, kind, size, price }).ok).toBe(false)
      expect({ ...account, next: 1 }).toEqual(newAccount())
    }
  )

  it("spends everything with Max, and never more", () => {
    for (const money of [1, 58.99, 59.06, 1234.567, 10_000]) {
      const account: Account = {
        ...newAccount(),
        cash: Math.round(money * MICRO),
        deposited: Math.round(money * MICRO),
      }
      const { market } = setUp(
        [[5800, 1000]],
        [
          [5900, 300],
          [6000, 100_000],
        ],
        account
      )
      const size = market.canBuy(account.cash, null)
      if (size)
        expect(
          market.place({ side: "buy", kind: "market", size, price: null }).ok
        ).toBe(true)
      expect(market.canBuy(account.cash, null)).toBe(0)
      checkBooks(account)
    }
  })

  it("adds up to the last millionth after 6,000 random moves and a reload each 500", () => {
    let seed = 7
    const draw = (n: number) => {
      seed = (seed * 48271) % 2147483647
      return seed % n
    }
    let account = newAccount()
    let market = new FakeMarket(sol, account)
    let middle = 5900
    const kinds = [
      "limit",
      "limit",
      "limit",
      "market",
      "ioc",
      "fok",
      "post_only",
    ] as const
    const roles = new Set<string>()
    for (let step = 0; step < 6000; step++) {
      if (step % 500 === 0) {
        const again = readAccount(JSON.stringify(account))
        expect(again).toEqual(account)
        account = again!
        market = new FakeMarket(sol, account)
      }
      middle += draw(7) - 3
      const side = (sign: number): Side =>
        Array.from({ length: 8 }, (_, i) => [
          middle + sign * (1 + i * 2),
          1 + draw(900),
        ])
      market.mirror(real(side(-1), side(1)))
      const open = market.open()
      if (open.length > 6) market.cancel(open[draw(open.length)].id)
      const buys = draw(2) === 0
      market.place({
        side: buys ? "buy" : "sell",
        kind: kinds[draw(kinds.length)],
        size: 1 + draw(700),
        price: middle + draw(31) - 15,
      })
      checkBooks(account)
      account.fills.slice(-3).forEach((f) => roles.add(f.side + f.role))
    }
    expect(roles.size).toBe(4)
    expect(account.fills.length).toBeGreaterThan(1000)
  })
})

describe("a saved account", () => {
  it("is refused when it is damaged or was edited", () => {
    const { account, market } = setUp([[5800, 1000]], [[5900, 300]])
    market.place({ side: "buy", kind: "market", size: 100, price: null })
    const text = JSON.stringify(account)
    expect(readAccount(text)).toEqual(account)
    expect(
      readAccount(text.replace(/"cash":\d+/, '"cash":999999999999'))
    ).toBeNull()
    for (const bad of [null, "", "{", "[]", '{"version":1}', "null"])
      expect(readAccount(bad)).toBeNull()
  })
})
