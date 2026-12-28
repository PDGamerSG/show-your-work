import { useEffect, useState } from "react"
import { currentMode } from "@/exchange/lib/modes"
import { pricesOf } from "@/exchange/lib/prices"

const KEEP_MS = 5 * 60_000
const kept = new Map<string, { at: number; prices: Promise<number[]> }>()

/** The last 24 hours, one price an hour. Kept for a while, because many rows ask at once. */
function lastDay(symbol: string): Promise<number[]> {
  const found = kept.get(symbol)
  if (found && Date.now() - found.at < KEEP_MS) return found.prices
  const prices = pricesOf()
    .getCandles(symbol, "1h", 1)
    .then((candles) => candles.map((c) => c.close))
  prices.catch(() => kept.delete(symbol))
  kept.set(symbol, { at: Date.now(), prices })
  return prices
}

const WIDTH = 100
const HEIGHT = 28

/** A small line of the last 24 hours. The change beside it says the same in numbers. */
export function Spark({
  symbol,
  up,
  className = "",
}: {
  symbol: string
  up: boolean
  className?: string
}) {
  const id = `${currentMode()} ${symbol}`
  const [found, setFound] = useState<{ id: string; prices: number[] }>()
  useEffect(() => {
    let current = true
    lastDay(symbol).then(
      (prices) => current && setFound({ id, prices }),
      () => {} // the row still has its numbers
    )
    return () => {
      current = false
    }
  }, [id, symbol])
  const prices = found?.id === id ? found.prices : []
  const low = Math.min(...prices)
  const span = Math.max(...prices) - low || 1
  const points = prices
    .map((p, i) => {
      const x = (i / Math.max(1, prices.length - 1)) * WIDTH
      const y = HEIGHT - 2 - ((p - low) / span) * (HEIGHT - 4)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(" ")
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`${up ? "text-up" : "text-down"} ${className}`}
    >
      {prices.length > 1 && (
        <polyline
          points={points}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      )}
    </svg>
  )
}
