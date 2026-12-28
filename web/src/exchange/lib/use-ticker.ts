import { useEffect, useRef, useState } from "react"
import { getTicker, pricesOf } from "./prices"
import type { Ticker } from "./rest"

/** The price and its last 24 hours: once in full, then each change as it happens. */
export function useTicker(symbol: string): Ticker | null {
  const [found, setFound] = useState<Ticker | null>(null)
  useEffect(() => {
    let current = true
    const prices = pricesOf()
    getTicker(prices, symbol).then(
      (t) =>
        current && setFound((live) => (live?.symbol === symbol ? live : t)),
      () => {} // the live feed still brings the price
    )
    const stop = prices.feed.on("ticker", `ticker.${symbol}`, (t) => {
      const open = Number(t.firstPrice)
      const change = Number(t.lastPrice) - open
      setFound({
        ...t,
        priceChange: String(change),
        priceChangePercent: open ? String(change / open) : "0",
      })
    })
    return () => {
      current = false
      stop()
    }
  }, [symbol])
  return found?.symbol === symbol ? found : null
}

/** "up" or "down" for a moment after the value moves. */
export function usePriceDirection(value: string | undefined) {
  const [direction, setDirection] = useState<"up" | "down" | null>(null)
  const previous = useRef<number | undefined>(undefined)
  useEffect(() => {
    const next = Number(value)
    if (!Number.isFinite(next)) return
    const last = previous.current
    previous.current = next
    if (last === undefined || last === next) return
    setDirection(next > last ? "up" : "down")
    const timer = setTimeout(() => setDirection(null), 600)
    return () => clearTimeout(timer)
  }, [value])
  return direction
}
