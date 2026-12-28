import { CrashDays } from "@/components/crashes"
import { LateOrders } from "@/components/late"
import { RefusedTrades } from "@/components/refused"
import { Part, Section } from "@/components/section"
import { Await, Nothing } from "@/components/states"
import { load } from "@/lib/data"
import { date, percent } from "@/lib/format"
import type { Limit, Period } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"

export function Risk({ period }: { period: Period }) {
  const crashes = useData(`crashes/${period}`, () => load.crashes(period))
  const limits = useData(`limits/${period}`, () => load.limits(period))
  const refused = useData(`refused/${period}`, () => load.refused(period))
  const late = useData(`late/${period}`, () => load.late(period))
  return (
    <Section
      id="risk"
      title="Did the rules save us?"
      notes={[
        ["Positions from", period === "final" ? "Final test" : "Practice"],
        ["Checks", "Looked at after the result"],
      ]}
    >
      <Part title="The same crash on any other day" className="mt-0">
        <Await from={crashes} what="the crashes" height={450}>
          {(data) => <CrashDays data={data} period={period} />}
        </Await>
      </Part>
      <Part title="How close did we come to each limit?" className="mt-8">
        <Await from={limits} what="the limits" height={520}>
          {({ rows }) => <LimitBars rows={rows} />}
        </Await>
      </Part>
      <Part title="The trades we refused" className="mt-9">
        <Await from={refused} what="the refused trades" height={760}>
          {(data) => <RefusedTrades data={data} period={period} />}
        </Await>
      </Part>
      <Part title="What if every order was late?" className="mt-9">
        <Await from={late} what="the delays" height={230}>
          {({ steps }) => <LateOrders steps={steps} />}
        </Await>
      </Part>
    </Section>
  )
}

function amount(value: number) {
  return percent(value, value < 0.1 ? 2 : 1).replace(/\.?0+%$/, "%")
}

function LimitBars({ rows }: { rows: Limit[] }) {
  if (!rows.length)
    return (
      <Nothing title="No limits on file">
        There are no limits to compare.
      </Nothing>
    )
  const scale = Math.max(1, ...rows.map((row) => row.used)) * 1.06
  const width = (value: number) => `${(value / scale) * 100}%`
  const grid =
    "grid grid-cols-[9rem_1fr_4rem] items-center gap-x-2 sm:grid-cols-[13rem_1fr_5rem] md:grid-cols-[minmax(0,31rem)_minmax(8rem,1fr)_5rem] md:gap-x-4"
  const label = "grid md:grid-cols-[1.25fr_0.85fr_1fr] md:items-center md:gap-2"
  return (
    <div className="max-w-4xl">
      <p className="max-w-[44rem]">
        No new position broke a size limit. We can always close a position. Net
        dollars show what remains after buys and sells cancel out. The line
        marks {percent(1, 0)} of each limit.
      </p>
      <div aria-hidden="true" className={cn(grid, "mt-4 text-base font-bold")}>
        <div className={label}>
          <span>
            <span className="hidden md:inline">Limit</span>
            <span className="md:hidden">Peak / limit</span>
          </span>
          <span className="hidden md:block">Date</span>
          <span className="hidden md:block md:text-right">Peak / limit</span>
        </div>
        <span />
        <span className="text-right">Used</span>
      </div>
      <dl className="border-t border-foreground/40 text-base leading-snug">
        {rows.map((row) => (
          <div key={row.name} className={cn(grid, "border-b border-border")}>
            <dt className={cn(label, "py-2")}>
              <span>{row.name}</span>
              <span className="text-muted-foreground">{date(row.date)}</span>
              <span className="tabular-nums md:text-right">
                <span className="sr-only">Peak </span>
                {amount(row.peak)}
                <span aria-hidden="true"> / </span>
                <span className="sr-only"> against a limit of </span>
                {amount(row.limit)}
              </span>
            </dt>
            <dd
              aria-hidden="true"
              className="relative flex h-full items-center"
            >
              <span
                className="h-3 bg-foreground"
                style={{ width: width(Math.min(1, row.used)) }}
              />
              {row.used > 1 && (
                <span
                  className="h-3 min-w-px bg-against"
                  style={{ width: width(row.used - 1) }}
                />
              )}
              <span
                className="absolute -inset-y-px z-1 w-0.5 -translate-x-1/2 bg-against outline-1 outline-background"
                style={{ left: width(1) }}
              />
            </dd>
            <dd
              className={cn(
                "text-right font-mono",
                row.used > 1 && "font-bold text-against"
              )}
            >
              {percent(row.used, row.used > 1 ? 1 : 0)}
              <span className="sr-only"> of the limit</span>
            </dd>
          </div>
        ))}
      </dl>
      <ul className="mt-3 space-y-1 text-base leading-6">
        {rows
          .filter((row) => row.note)
          .map((row) => (
            <li key={row.name}>
              <strong>{row.name}.</strong> {row.note}
            </li>
          ))}
      </ul>
    </div>
  )
}
