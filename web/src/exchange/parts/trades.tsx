import { useEffect, useMemo, useState } from "react"
import type { Trade } from "@/exchange/lib/rest"
import { pricesOf } from "@/exchange/lib/prices"
import {
  decimalsOf,
  formatPrice,
  formatQty,
  formatTime,
} from "@/exchange/lib/format"
import { baseOf } from "@/exchange/lib/market"
import { currentMode, TRADING } from "@/exchange/lib/modes"
import { Pressable } from "./pressable"
import { Skeleton } from "./skeleton"
import { useOrderForm } from "./order-form"

const MAX_TRADES = 60

export function Trades({ market }: { market: string }) {
  const [trades, setTrades] = useState<Trade[]>()
  const { fillFromBook } = useOrderForm()
  const pick = TRADING[currentMode()] ? fillFromBook : null

  useEffect(() => {
    const prices = pricesOf()
    prices
      .getTrades(market)
      .then((t) =>
        setTrades((live) => {
          // Trades that arrived on the live feed while we were asking are already here.
          const seen = new Set(live?.map((x) => x.id))
          return [...(live ?? []), ...t.filter((x) => !seen.has(x.id))].slice(
            0,
            MAX_TRADES
          )
        })
      )
      .catch(() => setTrades((live) => live ?? []))

    return prices.feed.on("trade", `trade.${market}`, (trade) => {
      setTrades((prev) => [trade, ...(prev ?? [])].slice(0, MAX_TRADES))
    })
  }, [market])

  // One decimal count for the whole column, so sizes line up on the point.
  const sizeScale = useMemo(() => {
    let decimals = 0
    for (const t of trades?.slice(0, 20) ?? [])
      decimals = Math.max(decimals, decimalsOf(t.quantity))
    return Math.min(decimals, 4)
  }, [trades])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-none items-center px-3 py-1.5 text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
        <span className="flex-1 text-left">Price</span>
        <span className="flex-1 text-right">Size ({baseOf(market)})</span>
        <span className="flex-1 text-right">Time</span>
      </div>
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
        {!trades &&
          Array.from({ length: 12 }, (_, i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-1">
              <Skeleton className="h-3 flex-1" />
              <Skeleton className="h-3 flex-1" />
              <Skeleton className="h-3 flex-1" />
            </div>
          ))}
        {trades?.length === 0 && (
          <p className="px-3 py-8 text-center text-sm text-muted-foreground">
            No trades yet.
          </p>
        )}
        {trades?.map((t, index) => (
          <TradeRow
            key={`${t.id}-${t.timestamp}`}
            trade={t}
            fresh={index === 0}
            sizeDecimals={sizeScale}
            onSelect={pick}
          />
        ))}
      </div>
    </div>
  )
}

function TradeRow({
  trade,
  fresh,
  sizeDecimals,
  onSelect,
}: {
  trade: Trade
  fresh: boolean
  sizeDecimals: number
  onSelect: ((price: string) => void) | null
}) {
  // isBuyerMaker means the aggressor sold into a resting bid, so paint it red.
  const sold = trade.isBuyerMaker
  return (
    <Pressable
      onPress={onSelect && (() => onSelect(trade.price))}
      title={`Use ${formatPrice(trade.price)} in your order`}
      className={`flex w-full items-center px-3 py-[3px] ${fresh ? (sold ? "flash-down" : "flash-up") : ""}`}
    >
      <span
        className={`flex-1 text-left font-mono text-xs tabular-nums ${sold ? "text-down" : "text-up"}`}
      >
        {formatPrice(trade.price)}
      </span>
      <span className="flex-1 text-right font-mono text-xs text-foreground/80 tabular-nums">
        {formatQty(trade.quantity, sizeDecimals)}
      </span>
      <span className="flex-1 text-right font-mono text-xs text-muted-foreground tabular-nums">
        {formatTime(trade.timestamp)}
      </span>
    </Pressable>
  )
}
