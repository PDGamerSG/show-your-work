import { Button } from "@/components/ui/button"
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { count } from "@/lib/format"
import { cn } from "@/lib/utils"
import { COLUMNS, nextSort, type Order, tradeName } from "./columns"
import type { Trade } from "./data"

/** Rows drawn at once. */
export const PAGE = 25

export const rowId = (id: number) => `trade-${id}`

export function TradeTable({
  trades,
  order,
  page,
  open,
  change,
}: {
  /** The matching trades, in order. */
  trades: Trade[]
  order: Order
  page: number
  open?: Trade
  change: (changes: Record<string, string | null>) => void
}) {
  const pages = Math.max(1, Math.ceil(trades.length / PAGE))
  const from = (page - 1) * PAGE
  const rows = trades.slice(from, from + PAGE)
  return (
    <div>
      <div
        role="region"
        aria-label="Trades"
        tabIndex={0}
        className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2"
      >
        <table className="w-full table-fixed text-sm">
          <caption className="sr-only">
            Matching trades. The headings sort them. Press a trade to open it.
          </caption>
          <TableHeader>
            <TableRow>
              {COLUMNS.map((column) => {
                const sorted = order.column === column
                return (
                  <TableHead
                    key={column.id}
                    aria-sort={
                      sorted
                        ? order.down
                          ? "descending"
                          : "ascending"
                        : undefined
                    }
                    className={cn("p-0", column.className)}
                  >
                    <button
                      type="button"
                      className={cn(
                        "flex h-11 w-full cursor-pointer items-center gap-0.5 px-1.5 whitespace-nowrap hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 sm:h-9",
                        !column.text && "flex-row-reverse",
                        sorted && "font-semibold text-foreground"
                      )}
                      onClick={() =>
                        change({ sort: nextSort(column, order), page: null })
                      }
                    >
                      {column.name}
                      {sorted && (
                        <svg
                          viewBox="0 0 8 8"
                          aria-hidden="true"
                          className="size-2 shrink-0"
                        >
                          <path
                            d={order.down ? "M0 1H8L4 7Z" : "M0 7H8L4 1Z"}
                            fill="currentColor"
                          />
                        </svg>
                      )}
                    </button>
                  </TableHead>
                )
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((t) => (
              <TableRow
                key={t.id}
                className={cn(
                  "relative h-11 cursor-pointer hover:bg-raised sm:h-8",
                  t === open && "bg-raised shadow-[inset_2px_0_0_var(--pen)]"
                )}
              >
                {COLUMNS.map((column) => (
                  <TableCell
                    key={column.id}
                    className={cn(
                      "px-1.5 py-0 align-middle whitespace-nowrap",
                      !column.text && "text-right",
                      column.className
                    )}
                  >
                    {column.id === "currency" ? (
                      <button
                        type="button"
                        id={rowId(t.id)}
                        aria-label={tradeName(t)}
                        aria-expanded={t === open}
                        className="block cursor-pointer after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
                        onClick={() =>
                          change({
                            trade: t === open ? null : String(t.id),
                            page: String(page),
                          })
                        }
                      >
                        {column.cell(t)}
                      </button>
                    ) : (
                      column.cell(t)
                    )}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </table>
      </div>
      {trades.length > 0 && (
        <nav
          aria-label="Pages of trades"
          className="flex items-center justify-between gap-3 border-t border-border p-2"
        >
          <Button
            variant="outline"
            className="sm:min-h-9"
            disabled={page <= 1}
            onClick={() => change({ page: String(page - 1) })}
          >
            Back
          </Button>
          <p role="status" className="text-center text-sm">
            {count(from + 1)} to {count(from + rows.length)} of{" "}
            {count(trades.length)}
          </p>
          <Button
            variant="outline"
            className="sm:min-h-9"
            disabled={page >= pages}
            onClick={() => change({ page: String(page + 1) })}
          >
            More
          </Button>
        </nav>
      )}
    </div>
  )
}
