import {
  type RefObject,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { decimalsOf, formatPrice } from "@/exchange/lib/format"
import {
  decimalsFor,
  groupLevels,
  groupingSteps,
  type Level,
  sizeDecimals,
} from "@/exchange/lib/grouping"
import {
  baseOf,
  quoteOf,
  showLots,
  showTicks,
  type Market,
} from "@/exchange/lib/market"
import { TRADING } from "@/exchange/lib/modes"
import { useSession } from "@/exchange/lib/use-session"
import { usePriceDirection } from "@/exchange/lib/use-ticker"
import { Button } from "@/components/ui/button"
import { useOrderForm } from "./order-form"
import { type DepthRow, DepthSide, ROW_HEIGHT } from "./depth-side"

type View = "both" | "bids" | "asks"
export type Which = "fake" | "real"

/** Enough rows for the tallest screen, even when levels are grouped. */
const DEEPEST = 200

const asText = (m: Market, levels: [number, number][]): Level[] =>
  levels.map(([ticks, lots]) => [showTicks(m, ticks), showLots(m, lots)])

/** The book from the prices, or the fake one with the visitor's orders in it. */
export function Depth({ which }: { which: Which }) {
  const session = useSession()
  const { market, real, fake, status, symbol } = session
  const [step, setStep] = useState<number>()
  const [view, setView] = useState<View>("both")
  const { fillFromBook } = useOrderForm()
  const pick = TRADING[session.mode] ? fillFromBook : null
  const listRef = useRef<HTMLDivElement>(null)
  const capacity = useRowCapacity(listRef)

  const book = which === "real" ? real : fake
  const shown = market && book && (which === "fake" || real?.ready)
  // The books change in place, so they are read on each draw. The session draws at most 5 times a second.
  const side = (name: "bids" | "asks"): Level[] | undefined => {
    if (!shown) return undefined
    if (which === "real") return asText(market, real!.levels(name, DEEPEST))
    return asText(
      market,
      fake!
        .depth(name === "bids" ? "buy" : "sell")
        .map((l) => [l.price, l.size])
    )
  }
  const bids = side("bids")
  const asks = side("asks")
  const mine = new Set(
    market && which === "fake"
      ? fake?.open().map((o) => showTicks(market, o.price))
      : []
  )

  const tick = market ? 10 ** -market.priceDigits : 0.01
  const steps = useMemo(() => groupingSteps(tick), [tick])
  const activeStep = step ?? steps[0]
  const priceDecimals = decimalsFor(activeStep)
  const sizeScale = sizeDecimals([...(asks ?? []), ...(bids ?? [])])

  const rowsPerSide = view === "both" ? Math.floor(capacity / 2) : capacity
  const askRows = sideRows(asks, activeStep, "ask", rowsPerSide)
  const bidRows = sideRows(bids, activeStep, "bid", rowsPerSide)
  const maxTotal = Math.max(askRows.maxTotal, bidRows.maxTotal)

  const bestBid = bids?.[0]?.[0]
  const bestAsk = asks?.[0]?.[0]
  const spread =
    bestBid && bestAsk ? Number(bestAsk) - Number(bestBid) : undefined
  const spreadPercent =
    spread !== undefined && bestAsk
      ? (spread / Number(bestAsk)) * 100
      : undefined

  const middle =
    bestBid && bestAsk
      ? String((Number(bestBid) + Number(bestAsk)) / 2)
      : undefined
  const direction = usePriceDirection(middle)

  if (status === "failed")
    return (
      <Message>
        <p>Prices cannot be reached right now.</p>
        <Button variant="outline" onClick={() => session.retry()}>
          Try again
        </Button>
      </Message>
    )
  if (which === "fake" && market && !fake)
    return (
      <Message>
        <p>
          Fake trading works for spot pairs priced in dollars. Pick one of those
          to trade.
        </p>
      </Message>
    )

  return (
    <div
      className={`@container flex min-h-0 flex-1 flex-col ${status === "live" ? "" : "opacity-60"}`}
    >
      <div className="flex flex-none items-center justify-between gap-2 px-2 py-1.5">
        <ViewToggle view={view} onChange={setView} />
        <GroupSelect steps={steps} value={activeStep} onChange={setStep} />
      </div>

      <div className="flex flex-none items-center px-3 pb-1 text-xs text-muted-foreground">
        <span className="flex-1 text-left">Price</span>
        <span className="flex-1 text-right">Size ({baseOf(symbol)})</span>
        <span className="flex-1 text-right">Total</span>
      </div>

      <div
        ref={listRef}
        className="flex min-h-0 flex-1 flex-col overflow-hidden"
      >
        {view !== "bids" && (
          <DepthSide
            rows={askRows.rows}
            side="ask"
            maxTotal={maxTotal}
            priceDecimals={priceDecimals}
            sizeDecimals={sizeScale}
            mine={mine}
            onSelect={pick && ((row) => pick(row.price.toFixed(priceDecimals)))}
            align="bottom"
          />
        )}

        <div
          className={`flex flex-none items-center justify-between gap-2 border-y border-border px-3 py-2 ${view === "both" ? "" : "order-first"}`}
        >
          <span
            className={`font-mono text-base font-semibold tabular-nums ${direction === "up" ? "flash-up" : direction === "down" ? "flash-down" : ""}`}
          >
            {middle ? formatPrice(middle, decimalsOf(bestAsk) + 1) : "—"}
          </span>
          <span className="truncate text-right font-mono text-xs text-muted-foreground tabular-nums">
            {spread !== undefined ? (
              <>
                spread{" "}
                <span className="@max-[20rem]:hidden">
                  {formatPrice(spread, decimalsOf(bestAsk))} ·{" "}
                </span>
                {spreadPercent!.toFixed(3)}%
              </>
            ) : (
              quoteOf(symbol)
            )}
          </span>
        </div>

        {view !== "asks" && (
          <DepthSide
            rows={bidRows.rows}
            side="bid"
            maxTotal={maxTotal}
            priceDecimals={priceDecimals}
            sizeDecimals={sizeScale}
            mine={mine}
            onSelect={pick && ((row) => pick(row.price.toFixed(priceDecimals)))}
          />
        )}
      </div>

      <BookRatio bidVolume={bidRows.maxTotal} askVolume={askRows.maxTotal} />
    </div>
  )
}

/** Grouped, trimmed to what fits, with a running total. */
function sideRows(
  levels: Level[] | undefined,
  step: number,
  side: "bid" | "ask",
  rows: number
) {
  let running = 0
  const out: DepthRow[] = groupLevels(levels ?? [], step, side)
    .slice(0, Math.max(1, rows))
    .map(([price, quantity]) => ({
      price,
      quantity,
      total: (running += quantity),
    }))
  return { rows: side === "ask" ? out.reverse() : out, maxTotal: running }
}

const Message = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-sm text-muted-foreground">
    {children}
  </div>
)

/* The book fills whatever height the panel gives it, so the same component
   shows five levels a side in a phone sheet and twenty on a desktop column. */
function useRowCapacity(ref: RefObject<HTMLElement | null>) {
  const [capacity, setCapacity] = useState(14)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(() => {
      // 48px is the spread row that sits between the two sides.
      const usable = element.clientHeight - 48
      setCapacity(Math.max(6, Math.floor(usable / ROW_HEIGHT)))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])

  return capacity
}

function BookRatio({
  bidVolume,
  askVolume,
}: {
  bidVolume: number
  askVolume: number
}) {
  const total = bidVolume + askVolume
  if (total <= 0) return null
  const bidShare = (bidVolume / total) * 100
  return (
    <div className="flex flex-none items-center gap-2 border-t border-border px-3 py-2">
      <span className="font-mono text-xs text-up tabular-nums">
        {bidShare.toFixed(0)}%
      </span>
      <div className="flex h-1 flex-1 overflow-hidden rounded-full bg-down/30">
        <div
          className="h-full bg-up transition-[width] duration-500"
          style={{ width: `${bidShare}%` }}
        />
      </div>
      <span className="font-mono text-xs text-down tabular-nums">
        {(100 - bidShare).toFixed(0)}%
      </span>
    </div>
  )
}

function ViewToggle({
  view,
  onChange,
}: {
  view: View
  onChange: (view: View) => void
}) {
  const options: { value: View; label: string; icon: ReactNode }[] = [
    {
      value: "both",
      label: "Buyers and sellers",
      icon: (
        <>
          <rect x="3" y="3" width="14" height="6" rx="1" />
          <rect x="3" y="11" width="14" height="6" rx="1" />
        </>
      ),
    },
    {
      value: "bids",
      label: "Buyers only",
      icon: <rect x="3" y="10" width="14" height="7" rx="1" />,
    },
    {
      value: "asks",
      label: "Sellers only",
      icon: <rect x="3" y="3" width="14" height="7" rx="1" />,
    },
  ]
  return (
    <div className="flex items-center gap-0.5">
      {options.map(({ value, label, icon }) => (
        <button
          key={value}
          type="button"
          aria-label={label}
          aria-pressed={view === value}
          onClick={() => onChange(value)}
          className={`flex h-9 w-9 items-center justify-center rounded-md transition-[background-color,color,scale] active:scale-90 lg:h-8 lg:w-8 ${view === value ? "bg-foreground/10 text-foreground" : "text-muted-foreground hover:bg-foreground/10 hover:text-foreground"}`}
        >
          <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            {icon}
          </svg>
        </button>
      ))}
    </div>
  )
}

function GroupSelect({
  steps,
  value,
  onChange,
}: {
  steps: number[]
  value: number
  onChange: (step: number) => void
}) {
  return (
    <label className="flex items-center gap-1.5">
      <span className="sr-only">Price grouping</span>
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-9 cursor-pointer rounded-md border border-border bg-raised px-1.5 font-mono text-xs text-muted-foreground tabular-nums transition-colors duration-200 outline-none hover:border-foreground/40 hover:text-foreground lg:h-8"
      >
        {steps.map((step) => (
          <option
            key={step}
            value={step}
            className="bg-elevated text-foreground"
          >
            {formatPrice(step, decimalsFor(step))}
          </option>
        ))}
      </select>
    </label>
  )
}
