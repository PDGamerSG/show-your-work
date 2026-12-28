import { actionColour, VoteShape } from "@/components/marks"
import { CURRENCY_NAMES } from "@/lib/day"
import { count, date, percent, signedMoney } from "@/lib/format"
import type { ReactNode } from "react"
import type { Trade } from "./data"
import { exitName } from "./filters"
import { gainColour, multiple } from "./words"

export interface Column {
  id: string
  name: string
  /** What the numbers are sorted by. */
  value: (t: Trade) => number | string
  cell: (t: Trade) => ReactNode
  text?: boolean
  /** Width, and from which screen width on the column is shown. */
  className: string
}

// The side menu takes room from 40rem on, so a small tablet shows less than a large one. From
// `roomy` on the panel stands beside the table, and there is less room again.
const TABLET = "max-sm:hidden"
const LARGE_TABLET = "max-[56rem]:hidden"
const ROOMY = "max-split:hidden roomy:max-[104rem]:hidden"

const colour = (x: number, content: string) => (
  <span className={gainColour(x)}>{content}</span>
)

export const COLUMNS: Column[] = [
  {
    id: "number",
    name: "No.",
    value: (t) => t.id,
    cell: (t) => <span className="text-muted-foreground">{t.id}</span>,
    className: `w-11 ${LARGE_TABLET}`,
  },
  {
    id: "currency",
    name: "Trade",
    value: (t) => t.currency + (t.side > 0 ? "0" : "1"),
    cell: (t) => (
      <span className="flex items-center gap-1.5 whitespace-nowrap">
        <VoteShape
          value={t.side}
          className={`size-3 ${actionColour(t.side)}`}
        />
        <strong>{t.currency}</strong>
        <span className="max-sm:sr-only">{t.side > 0 ? "Buy" : "Sell"}</span>
      </span>
    ),
    text: true,
    className: "w-[24%] sm:w-23",
  },
  {
    id: "opened",
    name: "Opened",
    value: (t) => t.opened,
    cell: (t) => date(t.opened),
    className: `w-22 ${LARGE_TABLET}`,
  },
  {
    id: "closed",
    name: "Closed",
    value: (t) => t.closed,
    cell: (t) => date(t.closed),
    className: "w-[28%] sm:w-22",
  },
  {
    id: "days",
    name: "Days",
    value: (t) => t.days,
    cell: (t) => count(t.days),
    className: `w-12 ${TABLET}`,
  },
  {
    id: "size",
    name: "Size",
    value: (t) => t.size,
    cell: (t) => percent(t.size),
    className: `w-13 ${ROOMY}`,
  },
  {
    id: "price",
    name: "Price",
    value: (t) => t.price,
    cell: (t) => signedMoney(t.price),
    className: `w-19 ${ROOMY}`,
  },
  {
    id: "interest",
    name: "Interest",
    value: (t) => t.interest,
    cell: (t) => signedMoney(t.interest),
    className: `w-18 ${ROOMY}`,
  },
  {
    id: "costs",
    name: "Costs",
    value: (t) => t.costs,
    cell: (t) => signedMoney(-t.costs),
    className: `w-15 ${ROOMY}`,
  },
  {
    id: "net",
    name: "Net",
    value: (t) => t.net,
    cell: (t) => colour(t.net, signedMoney(t.net)),
    className: "w-[25%] font-semibold sm:w-19",
  },
  {
    id: "multiple",
    name: "Result",
    value: (t) => t.multiple,
    cell: (t) => multiple(t.multiple),
    className: "w-[23%] sm:w-16",
  },
  {
    id: "worst",
    name: "Worst",
    value: (t) => t.worst,
    cell: (t) => multiple(t.worst),
    className: `w-16 ${LARGE_TABLET}`,
  },
  {
    id: "best",
    name: "Best",
    value: (t) => t.best,
    cell: (t) => multiple(t.best),
    className: `w-15 ${LARGE_TABLET}`,
  },
  {
    id: "exit",
    name: "Closed by",
    value: (t) => exitName(t.exitReason),
    cell: (t) => exitName(t.exitReason).replace("Votes changed", "Votes"),
    text: true,
    className: `w-20 ${TABLET}`,
  },
]

export interface Order {
  column: Column
  down: boolean
}

/** Newest first, unless the address asks for another order. */
export function readOrder(sort: string | null): Order {
  const [, id, way] = sort?.match(/^([a-z]+)-(up|down)$/) ?? []
  const column = COLUMNS.find((c) => c.id === id)
  return column
    ? { column, down: way === "down" }
    : { column: COLUMNS.find((c) => c.id === "closed")!, down: true }
}

export function inOrder(trades: Trade[], { column, down }: Order): Trade[] {
  const way = down ? -1 : 1
  return trades
    .map((t) => ({ t, value: column.value(t) }))
    .sort((a, b) => {
      if (a.value === b.value) return way * (a.t.id - b.t.id)
      return a.value < b.value ? -way : way
    })
    .map(({ t }) => t)
}

/** A heading that is pressed again turns the order round. Numbers and dates start from the top. */
export function nextSort(column: Column, order: Order): string {
  const down = order.column === column ? !order.down : !column.text
  return `${column.id}-${down ? "down" : "up"}`
}

export const tradeName = (t: Trade) =>
  `Trade ${t.id}, ${t.side > 0 ? "buy" : "sell"} ${CURRENCY_NAMES[t.currency]}, closed ${date(t.closed)}, ${signedMoney(t.net)}`
