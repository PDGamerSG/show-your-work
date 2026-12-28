import type { ReactNode } from "react"
import { count, money, percent, signedPercent } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Facts } from "./facts"
import { score } from "./words"

export const gain = (x: number) => {
  const shown = Number((x * 100).toFixed(1))
  return shown > 0 ? "text-for" : shown < 0 ? "text-against" : ""
}

const ROWS: {
  name: string
  show: (f: Facts) => string
  colour?: (f: Facts) => string
}[] = [
  {
    name: "Return",
    show: (f) => signedPercent(f.totalReturn),
    colour: (f) => gain(f.totalReturn),
  },
  { name: "Largest fall", show: (f) => percent(f.largestFall) },
  { name: "Trades", show: (f) => count(f.trades) },
  {
    name: "Trades won",
    show: (f) => (f.winRate === null ? "none" : percent(f.winRate, 0)),
  },
  { name: "Costs", show: (f) => money(f.costs) },
  {
    name: "Months on target",
    show: (f) => `${f.monthsHit} of ${f.months}`,
  },
  { name: "Score", show: (f) => score(f.score) },
]

export interface Column {
  id: string
  head: ReactNode
  facts: Facts
  /** The visitor's own, in larger numbers. */
  strong?: boolean
}

export function FactsTable({
  label,
  columns,
}: {
  label: string
  columns: Column[]
}) {
  return (
    <table aria-label={label} className="w-full table-fixed text-base">
      <thead>
        <tr className="align-bottom">
          <td className="w-[38%]" />
          {columns.map((c) => (
            <th
              key={c.id}
              scope="col"
              className="pb-2 pl-2 text-right text-sm leading-4.5 font-medium"
            >
              {c.head}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {ROWS.map((row) => (
          <tr key={row.name} className="border-t border-border">
            <th
              scope="row"
              className="h-10 text-left leading-5 font-normal text-muted-foreground"
            >
              {row.name}
            </th>
            {columns.map(({ id, facts, strong }) => (
              <td
                key={id}
                className={cn(
                  "h-10 pl-2 text-right whitespace-nowrap",
                  strong && "font-semibold",
                  row.colour?.(facts)
                )}
              >
                {row.show(facts)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
