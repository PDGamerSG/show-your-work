import { useState } from "react"
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"
import { PERIOD_NAMES } from "@/components/footer"
import { VerdictMark } from "@/components/marks"
import { Await } from "@/components/states"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import { load } from "@/lib/data"
import { count, date, money, percent, signedPercent } from "@/lib/format"
import { verdictKind } from "@/lib/lineup"
import {
  change,
  COMPARISONS,
  lastValue,
  niceTicks,
  yearTicks,
  type Comparison,
} from "@/lib/results"
import type { Equity, Factor, Num, Period, Summary } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"

type Choice = Comparison["id"]
type Row = { day: string; value: Num } & Partial<Record<Choice, Num>>

const usable = (x: Num | undefined): x is number =>
  typeof x === "number" && Number.isFinite(x)
const direction = (x: Num) =>
  !usable(x) || x === 0 ? "text-noview" : x > 0 ? "text-for" : "text-against"

/** The balance as a price chart, with the simple choices beside it as a list of markets. */
export function Overview({ period }: { period: Period }) {
  const equity = useData(`equity/${period}`, () => load.equity(period))
  const [chosen, setChosen] = useState<Choice>("system")
  return (
    <section
      aria-label={`Balance, ${PERIOD_NAMES[period].toLowerCase()}`}
      className="panel flex flex-col overflow-hidden [&>[role=status]]:p-5"
    >
      <Await from={equity} what="the balance" height={[414, 474]}>
        {(data) => (
          <>
            <Chart equity={data} chosen={chosen} period={period} />
            <Markets equity={data} chosen={chosen} choose={setChosen} />
          </>
        )}
      </Await>
    </section>
  )
}

function Chart({
  equity,
  chosen,
  period,
}: {
  equity: Equity
  chosen: Choice
  period: Period
}) {
  const values = equity[chosen] ?? []
  const start = values.find(usable) ?? null
  const end = lastValue(values)
  const total = change(values)
  const name = COMPARISONS.find((c) => c.id === chosen)!.name
  const rows = equity.dates.map((day, i): Row => ({
    day,
    value: values[i],
    ...Object.fromEntries(COMPARISONS.map((c) => [c.id, equity[c.id]?.[i]])),
  }))
  // One scale for every choice, so a change of line is not a change of size.
  const ticks = niceTicks(
    COMPARISONS.flatMap((c) => equity[c.id] ?? []),
    5
  )
  const colour = usable(total) && total < 0 ? "var(--against)" : "var(--for)"
  return (
    <div className="flex grow flex-col px-4 pt-4 sm:px-5">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <div>
          <p className="text-base text-muted-foreground">
            {name}, {PERIOD_NAMES[period].toLowerCase()}
          </p>
          <p className="mt-0.5 flex items-baseline gap-2.5">
            <span className="text-2xl leading-8 font-semibold tracking-tight">
              {money(end)}
            </span>
            <span className={cn("font-semibold", direction(total))}>
              {signedPercent(total)}
            </span>
          </p>
        </div>
        <p className="text-sm text-muted-foreground">
          From {money(start)}. Above cash, after costs.
        </p>
      </div>
      <ChartContainer
        config={{}}
        role="group"
        aria-label={`Line chart. ${name} went from ${money(start)} on ${date(equity.dates[0])} to ${money(end)} on ${date(equity.dates.at(-1))}.`}
        className="mt-3 aspect-auto h-52 w-full text-sm sm:h-60 lg:h-auto lg:min-h-60 lg:grow lg:basis-0"
      >
        <ComposedChart
          data={rows}
          margin={{ top: 6, right: 0, bottom: 0, left: 0 }}
        >
          <defs>
            <linearGradient id="balance-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={colour} stopOpacity={0.26} />
              <stop offset="100%" stopColor={colour} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--grid)" />
          <XAxis
            dataKey="day"
            ticks={yearTicks(equity.dates)}
            tickFormatter={(d: string) => d.slice(0, 4)}
            interval="preserveStartEnd"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
          />
          <YAxis
            orientation="right"
            domain={[ticks[0], ticks[ticks.length - 1]]}
            ticks={ticks}
            width={54}
            tickFormatter={(v: number) => `$${(v / 1e6).toFixed(1)}m`}
            tickLine={false}
            axisLine={false}
          />
          <ChartTooltip
            isAnimationActive={false}
            cursor={{ stroke: "var(--noview)", strokeDasharray: "3 3" }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as Row | undefined
              if (!active || !row) return null
              return (
                <div className="rounded-lg border border-input bg-popover px-3 py-2 text-base shadow-xl shadow-black/40">
                  <p className="text-sm text-muted-foreground">
                    {date(row.day)}
                  </p>
                  {COMPARISONS.map((c) => (
                    <p
                      key={c.id}
                      className={cn(
                        "flex justify-between gap-6",
                        c.id === chosen
                          ? "font-semibold"
                          : "text-muted-foreground"
                      )}
                    >
                      {c.name} <span>{money(row[c.id])}</span>
                    </p>
                  ))}
                </div>
              )
            }}
          />
          {usable(start) && (
            <ReferenceLine
              y={start}
              stroke="var(--pencil)"
              strokeDasharray="3 4"
            />
          )}
          {COMPARISONS.filter((c) => c.id !== chosen).map((c) => (
            <Line
              key={c.id}
              dataKey={c.id}
              type="linear"
              stroke={c.id === "system" ? "var(--foreground)" : "var(--pencil)"}
              strokeWidth={c.id === "system" ? 1.5 : 1}
              dot={false}
              activeDot={false}
              isAnimationActive={false}
            />
          ))}
          <Area
            dataKey="value"
            type="linear"
            stroke={colour}
            strokeWidth={2}
            fill="url(#balance-fill)"
            baseValue={ticks[0]}
            isAnimationActive={false}
            activeDot={{ r: 4, stroke: "var(--panel)", strokeWidth: 2 }}
          />
        </ComposedChart>
      </ChartContainer>
    </div>
  )
}

function Markets({
  equity,
  chosen,
  choose,
}: {
  equity: Equity
  chosen: Choice
  choose: (id: Choice) => void
}) {
  return (
    <ul
      aria-label="Compare with simple choices"
      className="mt-3 grid grid-cols-2 border-t border-border sm:grid-cols-4"
    >
      {COMPARISONS.map((c) => {
        const total = change(equity[c.id] ?? [])
        const active = c.id === chosen
        return (
          <li
            key={c.id}
            className="border-border max-sm:even:border-l max-sm:nth-[n+3]:border-t sm:not-first:border-l"
          >
            <button
              type="button"
              aria-pressed={active}
              onClick={() => choose(c.id)}
              className={cn(
                "relative flex w-full cursor-pointer flex-col px-4 py-3 text-left transition-colors outline-none before:absolute before:inset-x-0 before:-top-px before:h-0.5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:px-5",
                active
                  ? "bg-raised before:bg-foreground"
                  : "hover:bg-raised/60 active:bg-raised"
              )}
            >
              <span className="text-base text-muted-foreground">{c.name}</span>
              <span className={cn("font-semibold", direction(total))}>
                {signedPercent(total)}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** The numbers a trader asks for first, in one line. */
export function Ticker({ period }: { period: Period }) {
  const data = useData(`summary/${period}`, () => load.summary(period))
  const s = data.status === "ready" ? data.data : null
  const facts: [string, string][] = [
    ["A year", signedPercent(s?.yearly_return)],
    ["Largest fall", percent(s?.largest_drawdown)],
    ["Trades", count(s?.trades)],
    ["Trades that made money", percent(s?.win_rate, 0)],
    ["Sharpe ratio", sharpe(s)],
    ["Costs paid", money(s?.costs)],
    ["Months at target", s ? `${s.months_hit} of ${s.months}` : ""],
  ]
  if (data.status === "error") return null
  return (
    <dl
      aria-label={`${PERIOD_NAMES[period]} in numbers`}
      className="panel mt-4 grid grid-cols-2 gap-x-6 gap-y-4 px-4 py-4 sm:grid-cols-4 sm:px-6 lg:mt-5 lg:flex lg:justify-between"
    >
      {facts.map(([name, value], i) => (
        <div
          key={name}
          className={cn(i === facts.length - 1 && "max-lg:hidden")}
        >
          <dt className="text-sm text-muted-foreground">{name}</dt>
          <dd className="mt-0.5 min-h-6 font-semibold">{s ? value : ""}</dd>
        </div>
      ))}
    </dl>
  )
}

const sharpe = (s: Summary | null) =>
  usable(s?.sharpe) ? s.sharpe.toFixed(2).replace("-", "−") : "not available"

/** Each factor against its fakes, drawn as depth, the way an order book shows size. */
export function FakesBeaten({ period }: { period: Period }) {
  const data = useData(`factors/${period}`, () => load.factors(period))
  return (
    <section
      aria-labelledby="beaten-title"
      className="panel mt-4 overflow-hidden lg:mt-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 px-4 pt-5 pb-3 sm:px-6">
        <h2 id="beaten-title" className="text-lg">
          Did each factor beat its fakes?
        </h2>
        <p className="text-base text-muted-foreground">
          A fake is the same factor, acting on the wrong days. Luck alone lands
          near the middle.
        </p>
      </div>
      <Await from={data} what="the factors" height={[366, 256]}>
        {(factors) => (
          <ul className="pb-2">
            {factors.map((f) => (
              <FactorRow key={f.factor} factor={f} />
            ))}
          </ul>
        )}
      </Await>
    </section>
  )
}

function FactorRow({ factor }: { factor: Factor }) {
  const { fakes_beaten: beaten, fakes } = factor
  const share = usable(beaten) && fakes > 0 ? beaten / fakes : null
  const kind = verdictKind(factor.verdict)
  return (
    <li className="relative isolate grid grid-cols-[1fr_auto] items-center gap-x-6 border-t border-border px-4 py-3 sm:grid-cols-[7rem_1fr_8rem_12rem] sm:px-6">
      {share !== null && (
        <>
          <span
            aria-hidden="true"
            className={cn(
              "absolute inset-y-0 left-0 -z-10",
              kind === "better" ? "bg-for/14" : "bg-raised"
            )}
            style={{ width: `${share * 100}%` }}
          />
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-1/2 -z-10 w-px bg-rule"
          />
        </>
      )}
      <strong className="font-semibold">{factor.name}</strong>
      <span className="text-base text-muted-foreground max-sm:hidden">
        {factor.question}
      </span>
      <span className="text-right">
        {usable(beaten) ? `${count(beaten)} of ${count(fakes)}` : "not tested"}
      </span>
      <span
        className={cn(
          "flex items-center gap-2 text-base max-sm:col-span-2 sm:pl-4",
          kind === "better" ? "text-for" : "text-muted-foreground"
        )}
      >
        <VerdictMark kind={kind} className="size-4" />
        {factor.verdict}
      </span>
    </li>
  )
}
