import { baseOf, quoteOf, type Market } from "./market"
import type { Snapshot } from "./real-book"

/**
 * Public prices, asked for through our own address because the exchange does not let other pages
 * read its answers directly. render.yaml lists the only paths that are passed on, all read-only.
 */
const BASE = "../backpack"

export interface Ticker {
  symbol: string
  firstPrice: string
  lastPrice: string
  high: string
  low: string
  priceChange: string
  /** A share: 0.0231 is 2.31%. */
  priceChangePercent: string
  quoteVolume: string
  volume: string
}
export interface Trade {
  id: number
  isBuyerMaker: boolean
  price: string
  quantity: string
  timestamp: number
}
export interface Candle {
  time: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

async function get<T>(
  path: string,
  query: Record<string, string | number> = {}
) {
  const search = new URLSearchParams(
    Object.entries(query).map(([k, v]) => [k, String(v)])
  )
  const response = await fetch(
    `${BASE}/${path}${search.size ? `?${search}` : ""}`,
    {
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    }
  )
  // A page in place of data means the address is not passed on, or the exchange said no.
  if (!response.ok || !response.headers.get("content-type")?.includes("json"))
    throw new Error(`No prices (${path}, ${response.status})`)
  return (await response.json()) as T
}

const KEEP_MS = 4_000
let kept: { at: number; tickers: Promise<Ticker[]> } | undefined

/** Several parts ask at once, so one answer is shared for a few seconds. */
export function getTickers(): Promise<Ticker[]> {
  if (!kept || Date.now() - kept.at > KEEP_MS) {
    const tickers = get<Ticker[]>("tickers")
    kept = { at: Date.now(), tickers }
    tickers.catch(() => (kept = undefined))
  }
  return kept.tickers
}

export async function getTicker(symbol: string): Promise<Ticker> {
  const found = (await getTickers()).find((t) => t.symbol === symbol)
  if (!found) throw new Error(`There is no market called ${symbol}`)
  return found
}

const digits = (step: string) => step.split(".")[1]?.length ?? 0

export async function getMarket(symbol: string): Promise<Market> {
  const m = await get<{
    filters: { price: { tickSize: string }; quantity: { stepSize: string } }
  }>("market", { symbol })
  return {
    symbol,
    base: baseOf(symbol),
    quote: quoteOf(symbol),
    priceDigits: digits(m.filters.price.tickSize),
    sizeDigits: digits(m.filters.quantity.stepSize),
  }
}

export async function getDepth(symbol: string): Promise<Snapshot> {
  const d = await get<Omit<Snapshot, "last"> & { lastUpdateId: string }>(
    "depth",
    { symbol }
  )
  return { last: Number(d.lastUpdateId), bids: d.bids, asks: d.asks }
}

export const getTrades = (symbol: string) => get<Trade[]>("trades", { symbol })

export async function getCandles(
  symbol: string,
  interval: string,
  days: number
): Promise<Candle[]> {
  const end = Math.floor(Date.now() / 1000)
  const rows = await get<Record<string, string>[]>("klines", {
    symbol,
    interval,
    startTime: Math.floor(end - days * 86_400),
    endTime: end,
  })
  return rows
    .map((k) => ({
      // "2026-12-28 07:00:00" is in UTC.
      time: Date.parse(`${k.start.replace(" ", "T")}Z`) / 1000,
      open: Number(k.open),
      high: Number(k.high),
      low: Number(k.low),
      close: Number(k.close),
      volume: Number(k.volume) || 0,
    }))
    .filter((c) => Number.isFinite(c.close) && Number.isFinite(c.time))
    .sort((a, b) => a.time - b.time)
}
