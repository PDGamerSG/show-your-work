import { useState } from "react"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { nearestFixing } from "@/lib/day"
import { count, date, money, percent } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { PeriodFile } from "./data"
import { gross, net, type Day } from "./sums"

const PICKS = [
  ["fullest", "Fullest book"],
  ["dollars", "Most dollars"],
  ["jumps", "Worst for the jumps"],
] as const

export function DayBar({
  file,
  days,
  at,
  go,
}: {
  file: PeriodFile
  days: Day[]
  at: number
  go: (at: number) => void
}) {
  const day = days[at]
  const { dates, picks } = file
  const [first, last] = [dates[0], dates[dates.length - 1]]
  const [typed, setTyped] = useState<string | null>(null)
  const shown = typed ?? day.date
  const outside = !(shown >= first && shown <= last)

  const held = day.weight.filter(Boolean).length
  const bet = net(day)
  const facts: [string, string][] = [
    ["Balance", money(day.balance)],
    ["Below its high", percent(1 - day.balance / day.peak, 2)],
    ["New positions", day.halfSize ? "Half size" : "Full size"],
    ["Open positions", count(held)],
    ["All positions", percent(gross(day))],
    [
      bet < 0 ? "Net dollars bought" : "Net dollars sold",
      percent(Math.abs(bet)),
    ],
  ]
  return (
    <section
      aria-label="The day"
      className="flex flex-wrap items-end gap-x-6 gap-y-4 px-4 py-4 sm:px-5"
    >
      <div>
        <label
          htmlFor="shock-day"
          className="mb-1 block text-sm leading-5 text-muted-foreground"
        >
          Positions held on
        </label>
        <div className="flex gap-1.5">
          <Button
            variant="outline"
            size="icon"
            aria-label="Day before"
            disabled={at === 0}
            onClick={() => go(at - 1)}
          >
            <ChevronLeftIcon />
          </Button>
          <Input
            id="shock-day"
            type="date"
            min={first}
            max={last}
            value={shown}
            aria-invalid={outside || undefined}
            aria-describedby="shock-day-help"
            className="w-42"
            onChange={(event) => {
              const { value } = event.target
              setTyped(value)
              if (value < first || value > last) return
              const found = nearestFixing(dates, value)
              if (found) go(dates.indexOf(found))
            }}
            onBlur={() => setTyped(null)}
          />
          <Button
            variant="outline"
            size="icon"
            aria-label="Day after"
            disabled={at === days.length - 1}
            onClick={() => go(at + 1)}
          >
            <ChevronRightIcon />
          </Button>
        </div>
        <p id="shock-day-help" className="sr-only">
          From {date(first)} to {date(last)}. On a day without a price we use
          the day before it.
        </p>
      </div>
      <div
        role="group"
        aria-label="Days to try"
        className="flex flex-wrap gap-1.5"
      >
        {PICKS.map(([id, name]) => (
          <Button
            key={id}
            variant="outline"
            aria-pressed={picks[id] === at}
            className={cn(
              "px-3 font-medium",
              picks[id] === at && "border-pen text-pen hover:border-pen"
            )}
            onClick={() => go(picks[id])}
          >
            {name}
          </Button>
        ))}
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 max-sm:w-full sm:flex sm:flex-wrap roomy:ml-auto">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm leading-5 text-muted-foreground">{label}</dt>
            <dd className="text-base font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
