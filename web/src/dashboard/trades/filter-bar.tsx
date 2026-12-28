import { useState } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { Trade } from "./data"
import { type Filter, FILTERS, type Picks } from "./filters"

function Choice({
  filter,
  trades,
  value,
  pick,
}: {
  filter: Filter
  trades: Trade[]
  value: string
  pick: (value: string) => void
}) {
  return (
    <label className="block min-w-0 text-sm leading-5 text-muted-foreground">
      {filter.name}
      <select
        value={value}
        onChange={(e) => pick(e.target.value)}
        className={cn(
          "mt-0.5 block h-11 w-full cursor-pointer truncate rounded-lg border bg-raised px-2 text-[1rem] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-10 sm:text-base",
          value ? "border-pen font-semibold" : "border-input"
        )}
      >
        <option value="">{filter.any}</option>
        {filter.options(trades).map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

/** On a phone the choices wait behind one button. */
export function FilterBar({
  trades,
  picks,
  change,
}: {
  trades: Trade[]
  picks: Picks
  change: (changes: Record<string, string | null>) => void
}) {
  const [open, setOpen] = useState(false)
  const on = Object.keys(picks).length
  return (
    <div>
      <Button
        variant="outline"
        className="w-full sm:hidden"
        aria-expanded={open}
        aria-controls="trade-filters"
        onClick={() => setOpen(!open)}
      >
        {open ? "Hide the filters" : on ? `Filters (${on} on)` : "Filters"}
      </Button>
      <div
        id="trade-filters"
        role="group"
        aria-label="Filters"
        className={cn(
          "grid grid-cols-2 gap-x-3 gap-y-2 max-sm:mt-3 sm:grid-cols-4 roomy:grid-cols-8",
          !open && "max-sm:hidden"
        )}
      >
        {FILTERS.map((filter) => (
          <Choice
            key={filter.id}
            filter={filter}
            trades={trades}
            value={picks[filter.id] ?? ""}
            pick={(value) => change({ [filter.id]: value || null })}
          />
        ))}
      </div>
    </div>
  )
}
