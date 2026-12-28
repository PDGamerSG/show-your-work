import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { count, percent, signedMoney } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Trade } from "./data"
import type { Picks } from "./filters"
import { FEW, GROUPS, groupTotals } from "./totals"
import { gainColour } from "./words"

const number = "px-2 py-0 text-right align-middle whitespace-nowrap"

export function Groups({
  trades,
  picks,
  group,
  change,
}: {
  trades: Trade[]
  picks: Picks
  group: { id: string; name: string }
  change: (changes: Record<string, string | null>) => void
}) {
  const rows = groupTotals(trades, picks, group.id)
  return (
    <section aria-labelledby="group-by" className="min-w-0">
      <h2 id="group-by" className="text-base">
        Group by
      </h2>
      <ToggleGroup
        variant="outline"
        size="sm"
        spacing={1}
        aria-labelledby="group-by"
        value={[group.id]}
        onValueChange={([id]) => id && change({ group: id })}
        className="mt-2 flex-wrap"
      >
        {GROUPS.map(({ id, name }) => (
          <ToggleGroupItem
            key={id}
            value={id}
            className="h-11 px-2.5 text-sm sm:h-8"
          >
            {name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <Table className="mt-2 table-fixed text-sm">
        <caption className="sr-only">
          Trades by {group.name.toLowerCase()}. Press a name to filter.
        </caption>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[42%] py-1 pl-0">{group.name}</TableHead>
            <TableHead className={cn(number, "py-1")}>Trades</TableHead>
            <TableHead className={cn(number, "py-1")}>Won</TableHead>
            <TableHead className={cn(number, "w-[24%] py-1 pr-0")}>
              Total
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ value, label, totals }) => {
            const picked = picks[group.id] === value
            return (
              <TableRow
                key={value}
                className={cn(
                  "relative hover:bg-raised",
                  picked && "shadow-[inset_2px_0_0_var(--pen)]"
                )}
              >
                <TableHead scope="row" className="p-0 align-middle">
                  <button
                    type="button"
                    aria-pressed={picked}
                    className={cn(
                      "h-11 w-full cursor-pointer pr-1 pl-2 text-left leading-4 font-normal after:absolute after:inset-0 focus-visible:outline-2 focus-visible:-outline-offset-2 sm:h-7",
                      picked && "font-semibold text-pen"
                    )}
                    onClick={() =>
                      change({ [group.id]: picked ? null : value })
                    }
                  >
                    {label}
                  </button>
                </TableHead>
                <TableCell className={number}>
                  {count(totals.trades)}
                  <span className="inline-block w-2 text-left text-muted-foreground">
                    {totals.trades > 0 && totals.trades < FEW && "*"}
                  </span>
                </TableCell>
                <TableCell className={number}>
                  {totals.winRate === null ? "" : percent(totals.winRate, 0)}
                </TableCell>
                <TableCell
                  className={cn(number, "pr-0", gainColour(totals.total))}
                >
                  {totals.trades > 0 && signedMoney(totals.total)}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
      <p className="mt-2 text-sm leading-5 text-muted-foreground">
        * Under {FEW} trades: too few to mean anything. Your other filters count
        here.
        {group.id === "factor" &&
          " Several factors can back one trade, so these rows overlap."}
      </p>
    </section>
  )
}
