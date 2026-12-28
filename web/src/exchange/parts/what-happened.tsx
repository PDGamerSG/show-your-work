import { useEffect, useRef } from "react"
import { formatPrice } from "@/exchange/lib/format"
import type { Fill } from "@/exchange/lib/fake"
import {
  MICRO,
  showLots,
  showTicks,
  worth,
  type Market,
} from "@/exchange/lib/market"

const SHOWN = 5
const money = (micro: number) => formatPrice(micro / MICRO, 2)

/** Who your order met, price by price, and what crossing the gap and the fee cost. */
export function WhatHappened({
  market,
  fills,
  middle,
}: {
  market: Market
  fills: Fill[]
  /** Halfway between the best buy and sell price, in ticks, just before the order. */
  middle: number | null
}) {
  const box = useRef<HTMLElement>(null)
  useEffect(() => {
    // The ticket is often taller than the screen, and this comes last in it.
    box.current?.scrollIntoView?.({ block: "nearest" })
  }, [fills])
  if (fills.length === 0) return null
  const lots = fills.reduce((n, f) => n + f.size, 0)
  const value = fills.reduce((n, f) => n + f.value, 0)
  const fee = fills.reduce((n, f) => n + f.fee, 0)
  const buying = fills[0].side === "buy"
  const atMiddle = middle === null ? null : worth(market, middle, lots)
  const gap =
    atMiddle === null ? null : buying ? value - atMiddle : atMiddle - value
  const average = value / worth(market, 1, lots)
  return (
    <section
      ref={box}
      aria-label="What happened to your order"
      className="rounded-xl border border-border bg-foreground/[0.03] p-3 text-xs"
    >
      <h3 className="text-sm font-semibold">What happened</h3>
      <p className="mt-1 leading-5 text-muted-foreground">
        {fills.length === 1
          ? `The best ${buying ? "seller" : "buyer"} was enough for all of it.`
          : `The best ${buying ? "seller" : "buyer"} was too small, so your order went on to worse prices.`}
      </p>
      <ol className="mt-2 tabular-nums">
        {fills.slice(0, SHOWN).map((f, i) => (
          <li
            key={f.id}
            className="flex justify-between border-t border-border/70 py-1"
          >
            <span>
              {i + 1}. {showLots(market, f.size)} {market.base}
            </span>
            <span>at {formatPrice(showTicks(market, f.price))}</span>
          </li>
        ))}
      </ol>
      {fills.length > SHOWN && (
        <p className="border-t border-border/70 py-1 text-muted-foreground">
          and {fills.length - SHOWN} more prices
        </p>
      )}
      <dl className="mt-1 tabular-nums">
        <Line
          name="Average price"
          text={formatPrice(
            average / 10 ** market.priceDigits,
            market.priceDigits
          )}
        />
        {gap !== null && (
          <Line name="Cost of not waiting" text={`$${money(gap)}`} />
        )}
        <Line name="Fee" text={`$${money(fee)}`} />
      </dl>
      <p className="mt-1 leading-4 text-muted-foreground">
        The cost of not waiting is the distance from the middle price. An order
        that waits does not pay it, but it may never trade.
      </p>
    </section>
  )
}

const Line = ({ name, text }: { name: string; text: string }) => (
  <div className="flex justify-between border-t border-border/70 py-1">
    <dt className="text-muted-foreground">{name}</dt>
    <dd>{text}</dd>
  </div>
)
