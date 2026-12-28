import { formatPrice, formatQty } from "@/exchange/lib/format"
import { Pressable } from "./pressable"

export const ROW_HEIGHT = 22

export type DepthRow = { price: number; quantity: number; total: number }

/* Bars grow from the right edge, away from the price column, so the price
   ladder stays legible and the depth reads as a single silhouette. */
export function DepthSide({
  rows,
  side,
  maxTotal,
  priceDecimals,
  sizeDecimals,
  mine,
  onSelect,
  align = "top",
}: {
  rows: DepthRow[]
  side: "bid" | "ask"
  maxTotal: number
  priceDecimals: number
  sizeDecimals: number
  /** Prices where the visitor has an order waiting. */
  mine: ReadonlySet<string>
  /** Null where nothing can be traded. The rows are then only to look at. */
  onSelect: ((row: DepthRow) => void) | null
  align?: "top" | "bottom"
}) {
  const tone = side === "bid" ? "text-up" : "text-down"
  const bar =
    side === "bid"
      ? "color-mix(in srgb, var(--for) 14%, transparent)"
      : "color-mix(in srgb, var(--against) 14%, transparent)"

  return (
    <div
      className={`flex min-h-0 flex-1 flex-col overflow-hidden ${align === "bottom" ? "justify-end" : "justify-start"}`}
    >
      {rows.map((row) => (
        <Pressable
          key={row.price}
          onPress={onSelect && (() => onSelect(row))}
          title={`Use ${formatPrice(row.price, priceDecimals)} in your order`}
          className="relative flex w-full flex-none items-center px-3"
          style={{ height: ROW_HEIGHT }}
        >
          <div
            className="absolute inset-y-0 right-0 transition-[width] duration-300 ease-out"
            style={{
              width: `${maxTotal > 0 ? (100 * row.total) / maxTotal : 0}%`,
              background: bar,
            }}
          />
          <span
            className={`relative z-10 flex-1 text-left font-mono text-xs tabular-nums ${tone}`}
          >
            {formatPrice(row.price, priceDecimals)}
            {mine.has(row.price.toFixed(priceDecimals)) && (
              <span className="ml-1.5 rounded-sm bg-pen px-1 text-[10px] font-semibold text-background">
                You
              </span>
            )}
          </span>
          <span className="relative z-10 flex-1 text-right font-mono text-xs text-foreground/80 tabular-nums">
            {formatQty(row.quantity, sizeDecimals)}
          </span>
          <span className="relative z-10 flex-1 text-right font-mono text-xs text-muted-foreground tabular-nums">
            {formatQty(row.total, Math.min(sizeDecimals, 2))}
          </span>
        </Pressable>
      ))}
    </div>
  )
}
