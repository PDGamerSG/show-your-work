import { useEffect, useRef, useState } from "react"
import { ChartManager, type ChartTheme } from "@/exchange/lib/chart"
import { pricesOf } from "@/exchange/lib/prices"
import { Panel } from "./panel"
import { Skeleton } from "./skeleton"

const REFRESH_MS = 30 * 1000

/* Each interval carries the window that shows a useful amount of history
   without asking the API for thousands of candles. */
const intervals = [
  { value: "1m", label: "1m", days: 0.5, intraday: true },
  { value: "5m", label: "5m", days: 2, intraday: true },
  { value: "15m", label: "15m", days: 5, intraday: true },
  { value: "1h", label: "1H", days: 14, intraday: true },
  { value: "4h", label: "4H", days: 60, intraday: true },
  { value: "1d", label: "1D", days: 365, intraday: false },
] as const

type Interval = (typeof intervals)[number]["value"]

/* The chart reads hex and rgb only, so the browser works out each colour first. */
const resolveColor = (value: string) => {
  const probe = document.createElement("span")
  probe.style.color = value
  document.body.appendChild(probe)
  const color = getComputedStyle(probe).color
  probe.remove()
  return color
}

const chartTheme = (): ChartTheme => ({
  background: resolveColor("var(--card)"),
  text: resolveColor("var(--muted-foreground)"),
  grid: resolveColor("var(--border)"),
  up: resolveColor("var(--for)"),
  down: resolveColor("var(--against)"),
})

export function ChartPanel({
  market,
  className = "",
}: {
  market: string
  className?: string
}) {
  const chartRef = useRef<HTMLDivElement>(null)
  const chartManagerRef = useRef<ChartManager | null>(null)
  const [interval, setIntervalValue] = useState<Interval>("1h")
  const [loading, setLoading] = useState(true)
  const [empty, setEmpty] = useState(false)

  useEffect(() => {
    let disposed = false
    const config = intervals.find((i) => i.value === interval)!

    const prices = pricesOf()

    const fetchCandles = () =>
      prices.getCandles(market, interval, config.days).catch(() => [])

    const init = async () => {
      setLoading(true)
      const [candles, digits] = await Promise.all([
        fetchCandles(),
        prices.getMarket(market).then(
          (m) => m.priceDigits,
          () => 2
        ),
      ])
      if (disposed || !chartRef.current) return
      chartManagerRef.current?.destroy()
      chartManagerRef.current = new ChartManager(
        chartRef.current,
        candles,
        chartTheme(),
        config.intraday,
        digits
      )
      chartManagerRef.current.fit()
      setEmpty(candles.length === 0)
      setLoading(false)
    }

    init()

    const onThemeChange = () =>
      chartManagerRef.current?.applyTheme(chartTheme())
    window.addEventListener("themechange", onThemeChange)

    const refreshTimer = setInterval(async () => {
      const candles = await fetchCandles()
      if (!disposed && candles.length > 0)
        chartManagerRef.current?.setData(candles)
    }, REFRESH_MS)

    return () => {
      disposed = true
      clearInterval(refreshTimer)
      window.removeEventListener("themechange", onThemeChange)
      chartManagerRef.current?.destroy()
      chartManagerRef.current = null
    }
  }, [market, interval])

  return (
    <Panel
      className={`relative overflow-hidden ${className}`}
      header={
        <div className="no-scrollbar flex w-full items-center gap-0.5 overflow-x-auto">
          {intervals.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              onClick={() => setIntervalValue(value)}
              aria-pressed={value === interval}
              className={`h-7 min-w-[2.25rem] rounded-md px-2 font-mono text-xs transition-colors duration-200 ${
                value === interval
                  ? "bg-foreground/10 font-semibold text-foreground"
                  : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      }
    >
      <div ref={chartRef} className="min-h-0 flex-1" />
      {loading && (
        <div className="absolute inset-x-3 top-14 bottom-3 flex items-end gap-1">
          {Array.from({ length: 28 }, (_, i) => (
            <Skeleton
              key={i}
              className="flex-1"
              style={{ height: `${20 + ((i * 37) % 70)}%` }}
            />
          ))}
        </div>
      )}
      {!loading && empty && (
        <div className="absolute inset-0 top-10 flex items-center justify-center">
          <p className="text-sm text-muted-foreground">
            No candles for this interval yet.
          </p>
        </div>
      )}
    </Panel>
  )
}
