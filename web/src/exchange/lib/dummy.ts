import type { Feed, LiveTicker } from "./feed"
import { baseOf, type Market } from "./market"
import type { Prices } from "./prices"
import type { Snapshot, Update } from "./real-book"
import type { Candle, Ticker, Trade } from "./rest"

/**
 * A made-up market in the nine currencies of our test. No price here is real.
 *
 * Every number is worked out from the clock, so there is nothing to store: a price, its chart, its
 * order book and its trades always agree, and every visitor sees the same market. Each currency
 * starts from its last price in our test. The gap on each side of the middle price is what the test
 * charges for one order. dummy.test.ts checks both against the test's own files.
 */
export const CURRENCIES: Record<
  string,
  { start: number; digits: number; gapBp: number }
> = {
  EUR: { start: 1.0695, digits: 5, gapBp: 2 },
  JPY: { start: 0.0061746, digits: 7, gapBp: 2 },
  GBP: { start: 1.277503, digits: 5, gapBp: 2 },
  CHF: { start: 1.156341, digits: 5, gapBp: 2 },
  AUD: { start: 0.651657, digits: 5, gapBp: 3 },
  NZD: { start: 0.538655, digits: 5, gapBp: 3 },
  CAD: { start: 0.696198, digits: 5, gapBp: 2 },
  SEK: { start: 0.0951682, digits: 6, gapBp: 5 },
  NOK: { start: 0.1002907, digits: 6, gapBp: 5 },
}
const CODES = Object.keys(CURRENCIES)
const SYMBOLS = CODES.map((code) => `${code}_USD`)

const SECOND = 1_000
const HOUR = 3_600 * SECOND
const DAY = 24 * HOUR
/** The moment each currency stood at its last price in our test. */
export const STARTED = Date.UTC(2026, 11, 24, 15)

/** A number from 0 to 1 that always comes out the same for the same inputs. */
function draw(...parts: number[]): number {
  let h = 2166136261
  for (const part of parts) {
    h = Math.imul(h ^ (part | 0), 16777619)
    h = Math.imul(h ^ (h >>> 15), 2246822519)
    h ^= h >>> 13
  }
  return (h >>> 0) / 4294967296
}

/**
 * Slow waves with fast ones on top, each four times as long as the last. Together they look like a
 * price: short moves are small and long moves are large. A day moves about 1%, more than a real
 * currency does, so that a visitor sees something happen.
 */
const WAVES = Array.from({ length: 10 }, (_, k) => {
  const length = 3 * SECOND * 4 ** k
  return { k, length, height: 0.009 * Math.sqrt(length / DAY) }
})

function wander(code: number, time: number): number {
  let sum = 0
  for (const { k, length, height } of WAVES) {
    const step = Math.floor(time / length)
    const part = time / length - step
    const smooth = part * part * (3 - 2 * part)
    const from = draw(code, k, step)
    const to = draw(code, k, step + 1)
    sum += height * ((from + (to - from) * smooth) * 2 - 1) * Math.sqrt(3)
  }
  return sum
}

export function priceAt(symbol: string, time: number): number {
  const code = CODES.indexOf(baseOf(symbol))
  const { start } = CURRENCIES[CODES[code]]
  return start * Math.exp(wander(code, time) - wander(code, STARTED))
}

const LEVELS = 40

/** Both sides of the book at one moment, in ticks and whole units of the currency. */
export function bookAt(symbol: string, time: number) {
  const code = CODES.indexOf(baseOf(symbol))
  const { start, digits, gapBp } = CURRENCIES[CODES[code]]
  const tick = 10 ** -digits
  const middle = priceAt(symbol, time) / tick
  const gap = (middle * gapBp) / 10_000
  // Prices stand on a fixed grid, so an order keeps its place while the middle moves.
  const grid = Math.max(1, Math.round((start * 0.4) / 10_000 / tick))
  const size = (at: number, side: number, away: number) => {
    // Each level changes its mind now and then, at its own moment.
    const patience = 4 * SECOND * (1 + 4 * draw(code, at, side))
    const mood = Math.floor(time / patience)
    // The best levels are small, so an order of a few thousand dollars has to climb a little.
    const dollars = 1_500 + 9_000 * draw(code, at, side, mood) * (1 + away / 3)
    return Math.max(1, Math.round(dollars / start))
  }
  const top = Math.floor((middle - gap) / grid)
  const bottom = Math.ceil((middle + gap) / grid)
  const bids = new Map<number, number>()
  const asks = new Map<number, number>()
  for (let i = 0; i < LEVELS; i++) {
    bids.set((top - i) * grid, size(top - i, 0, i))
    asks.set((bottom + i) * grid, size(bottom + i, 1, i))
  }
  return { bids, asks }
}

const show = (symbol: string, price: number) =>
  price.toFixed(CURRENCIES[baseOf(symbol)].digits)
const written = (symbol: string, levels: Iterable<[number, number]>) => {
  const { digits } = CURRENCIES[baseOf(symbol)]
  return [...levels].map(([ticks, lots]): [string, string] => [
    (ticks / 10 ** digits).toFixed(digits),
    String(lots),
  ])
}

/** What changed between two books, in the live feed's own form: a size of 0 takes a level away. */
export function changes(
  before: Map<number, number>,
  after: Map<number, number>
): [number, number][] {
  const found: [number, number][] = []
  for (const ticks of before.keys())
    if (!after.has(ticks)) found.push([ticks, 0])
  for (const [ticks, lots] of after)
    if (before.get(ticks) !== lots) found.push([ticks, lots])
  return found
}

const TRADE_EVERY = 700

/** About every second moment has a trade. It takes the best price on one side. */
function tradeAt(symbol: string, slot: number): Trade | null {
  const code = CODES.indexOf(baseOf(symbol))
  if (draw(code, slot, 1) < 0.5) return null
  const time = slot * TRADE_EVERY
  const { start, gapBp } = CURRENCIES[CODES[code]]
  const sold = draw(code, slot, 2) < 0.5
  const middle = priceAt(symbol, time)
  const dollars = 200 + 15_000 * draw(code, slot, 3) ** 3
  return {
    id: slot,
    isBuyerMaker: sold,
    price: show(symbol, middle * (1 + ((sold ? -1 : 1) * gapBp) / 10_000)),
    quantity: String(Math.max(1, Math.round(dollars / start))),
    timestamp: time,
  }
}

const volumeOf = (symbol: string, from: number, length: number) => {
  const code = CODES.indexOf(baseOf(symbol))
  // Larger currencies trade more. The order is the one in CURRENCIES.
  const daily = 90_000_000 / (1 + code)
  return (daily * length * (0.4 + 1.2 * draw(code, from / SECOND, 4))) / DAY
}

function candle(symbol: string, from: number, length: number): Candle {
  const now = Math.min(from + length, Date.now())
  const steps = 10
  const prices = Array.from({ length: steps + 1 }, (_, i) =>
    priceAt(symbol, from + ((now - from) * i) / steps)
  )
  return {
    time: from / SECOND,
    open: prices[0],
    high: Math.max(...prices),
    low: Math.min(...prices),
    close: prices[steps],
    volume:
      volumeOf(symbol, from, now - from) / CURRENCIES[baseOf(symbol)].start,
  }
}

const LENGTHS: Record<string, number> = {
  "1m": 60 * SECOND,
  "5m": 300 * SECOND,
  "15m": 900 * SECOND,
  "1h": HOUR,
  "4h": 4 * HOUR,
  "1d": DAY,
}

function lastDay(symbol: string, now = Date.now()): LiveTicker {
  const hours = Array.from({ length: 24 }, (_, i) =>
    candle(symbol, now - DAY + i * HOUR, HOUR)
  )
  const last = priceAt(symbol, now)
  const volume = hours.reduce((sum, h) => sum + h.volume, 0)
  return {
    symbol,
    firstPrice: show(symbol, hours[0].open),
    lastPrice: show(symbol, last),
    high: show(symbol, Math.max(last, ...hours.map((h) => h.high))),
    low: show(symbol, Math.min(last, ...hours.map((h) => h.low))),
    volume: String(Math.round(volume)),
    quoteVolume: String(Math.round(volume * CURRENCIES[baseOf(symbol)].start)),
  }
}

function ticker(symbol: string): Ticker {
  const day = lastDay(symbol)
  const change = Number(day.lastPrice) - Number(day.firstPrice)
  return {
    ...day,
    priceChange: String(change),
    priceChangePercent: String(change / Number(day.firstPrice)),
  }
}

const BOOK_EVERY = 250

/** Speaks like the live feed, so the rest of the page cannot tell them apart. */
class DummyFeed implements Pick<Feed, "on" | "onLine"> {
  /** The book each market last told its listeners about, and the number of that change. */
  private readonly told = new Map<
    string,
    { last: number; book: ReturnType<typeof bookAt> }
  >()

  on(
    kind: "depth" | "ticker" | "trade",
    stream: string,
    listener: (data: never) => void
  ) {
    const symbol = stream.split(".").at(-1)!
    const tell = listener as (data: Update | LiveTicker | Trade) => void
    if (kind === "depth") {
      const timer = setInterval(() => {
        const update = this.move(symbol)
        if (update) tell(update)
      }, BOOK_EVERY)
      return () => clearInterval(timer)
    }
    if (kind === "ticker") {
      const timer = setInterval(() => tell(lastDay(symbol)), SECOND)
      return () => clearInterval(timer)
    }
    let slot = Math.floor(Date.now() / TRADE_EVERY)
    const timer = setInterval(() => {
      const now = Math.floor(Date.now() / TRADE_EVERY)
      // A sleeping tab wakes up far behind. Nobody needs hours of old trades.
      slot = Math.max(slot, now - 60)
      while (slot < now) {
        const trade = tradeAt(symbol, ++slot)
        if (trade) tell(trade)
      }
    }, TRADE_EVERY)
    return () => clearInterval(timer)
  }

  /** The line is this page itself, so it never drops. */
  onLine() {
    return () => {}
  }

  snapshot(symbol: string): Snapshot {
    this.move(symbol)
    const { last, book } = this.told.get(symbol)!
    return {
      last,
      bids: written(symbol, book.bids),
      asks: written(symbol, book.asks),
    }
  }

  /** Bring the book up to now. The changes are numbered without gaps. */
  private move(symbol: string): Update | null {
    const before = this.told.get(symbol)
    const book = bookAt(symbol, Date.now())
    const bids = changes(before?.book.bids ?? new Map(), book.bids)
    const asks = changes(before?.book.asks ?? new Map(), book.asks)
    if (before && bids.length + asks.length === 0) return null
    const last = (before?.last ?? 0) + 1
    this.told.set(symbol, { last, book })
    return {
      first: last,
      last,
      bids: written(symbol, bids),
      asks: written(symbol, asks),
    }
  }
}

const feed = new DummyFeed()

export const isDummy = (symbol: string) => SYMBOLS.includes(symbol)
const known = (symbol: string) => {
  if (!isDummy(symbol)) throw new Error(`There is no market called ${symbol}`)
  return symbol
}

export const dummyMarket = (symbol: string): Market => ({
  symbol: known(symbol),
  base: baseOf(symbol),
  quote: "USD",
  priceDigits: CURRENCIES[baseOf(symbol)].digits,
  sizeDigits: 0,
})

export const dummy: Prices = {
  getTickers: async () => SYMBOLS.map(ticker),
  getMarket: async (symbol) => dummyMarket(symbol),
  getDepth: async (symbol) => feed.snapshot(known(symbol)),
  getTrades: async (symbol) => {
    const now = Math.floor(Date.now() / TRADE_EVERY)
    return Array.from({ length: 80 }, (_, i) =>
      tradeAt(known(symbol), now - i)
    ).filter((t) => t !== null)
  },
  getCandles: async (symbol, interval, days) => {
    const length = LENGTHS[interval]
    const end = Math.floor(Date.now() / length)
    const count = Math.ceil((days * DAY) / length)
    return Array.from({ length: count }, (_, i) =>
      candle(known(symbol), (end - count + 1 + i) * length, length)
    )
  },
  feed,
}
