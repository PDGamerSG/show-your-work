import { useState, type ReactNode } from "react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"
import { Envelope } from "@/components/envelope"
import { Fold } from "@/components/fold"
import { PassMark } from "@/components/marks"
import { SameMoney } from "@/components/same-money"
import { Part, Section } from "@/components/section"
import { Soon } from "@/components/soon"
import { Await, Nothing } from "@/components/states"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import { load } from "@/lib/data"
import {
  count,
  date,
  money,
  month,
  monthLetters,
  monthNames,
  percent,
  signedPercent,
} from "@/lib/format"
import {
  calendar,
  change,
  COMPARISONS,
  lastValue,
  lossNote,
  monthMark,
  niceTicks,
  otherResult,
  plainResult,
  versusSimple,
  yearTicks,
  type MonthMark,
} from "@/lib/results"
import type { Equity, Month, Num, Period, Summary } from "@/lib/types"
import { useData, type Loaded } from "@/lib/use-data"
import { cn } from "@/lib/utils"

/** The other period's result, so that nobody sees the good years without the bad ones. */
function OtherYears({
  period,
  onPeriod,
}: {
  period: Period
  onPeriod: (p: Period) => void
}) {
  const other = useData(`summary/${period}`, () => load.summary(period))
  if (other.status !== "ready") return null
  const s = other.data
  return (
    <p className="mt-3">
      <strong>
        {period === "development"
          ? "In the practice years"
          : "In the final test"}
        , {s.start.slice(0, 4)} to {s.end.slice(0, 4)}:
      </strong>{" "}
      {otherResult(s)}{" "}
      <button
        type="button"
        className="font-bold underline underline-offset-4"
        onClick={() => onPeriod(period)}
      >
        Show those years
      </button>
    </p>
  )
}

export function Results({
  period,
  other,
  onPeriod,
}: {
  period: Period
  other?: Period
  onPeriod: (p: Period) => void
}) {
  const summary = useData(`summary/${period}`, () => load.summary(period))
  const equity = useData(`equity/${period}`, () => load.equity(period))
  const months = useData(`months/${period}`, () => load.months(period))
  const s = summary.status === "ready" ? summary.data : null
  const plain = s && plainResult(s)

  return (
    <Section
      id="results"
      lines={[2, 1]}
      title={plain ? plain.headline : "Results"}
      intro={
        // Room for both sentences, so the numbers below stay put while they load.
        <div className="min-h-42 sm:min-h-23">
          {plain && (
            <>
              <p>{plain.detail}</p>
              {other && <OtherYears period={other} onPeriod={onPeriod} />}
            </>
          )}
        </div>
      }
      notes={
        s
          ? [
              ["From", date(s.start)],
              ["To", date(s.end)],
              ["Days", count(s.fixings)],
            ]
          : []
      }
    >
      <Await from={summary} what="the results" height={[416, 240]}>
        {(data) => <Numbers s={data} />}
      </Await>

      <Soon>
        <Await from={equity} what="the balance" height={[2004, 1594]}>
          {(data) =>
            data.dates.length === 0 ? (
              <Nothing title="No balance on file">
                There is nothing to draw for this period.
              </Nothing>
            ) : (
              <>
                <Balance equity={data} />
                <SameMoney period={period} summary={s} />
                <Drawdown equity={data} summary={s} />
              </>
            )
          }
        </Await>

        <Envelope period={period} summary={s} />

        <Months from={months} summary={s} />

        {s && (
          <>
            <Costs s={s} />
            <Losses s={s} />
            <Claims s={s} />
          </>
        )}
      </Soon>
    </Section>
  )
}

function Numbers({ s }: { s: Summary }) {
  const facts: [string, string, ReactNode][] = [
    [
      "Largest fall",
      percent(
        s.largest_drawdown === null ? null : Math.abs(s.largest_drawdown)
      ),
      s.drawdown_from && s.drawdown_to
        ? `${date(s.drawdown_from)} to ${date(s.drawdown_to)}`
        : "from the highest balance",
    ],
    [
      "Trades",
      count(s.trades),
      s.trades === 0
        ? "none opened"
        : `${count(s.wins)} made money (${percent(s.win_rate, 0)})`,
    ],
    [
      "Costs paid",
      money(s.costs),
      `plus ${money(s.financing)} to finance positions`,
    ],
    [
      "Average win",
      money(s.average_win),
      `average loss ${money(s.average_loss === null ? null : Math.abs(s.average_loss))}`,
    ],
    [
      "Usual yearly swing",
      percent(s.yearly_volatility),
      "how far a normal year strays",
    ],
    [
      "Return for the risk",
      s.sharpe === null
        ? "not available"
        : s.sharpe.toFixed(2).replace("-", "−"),
      "yearly return divided by that swing (Sharpe ratio)",
    ],
  ]
  return (
    <dl className="grid max-w-4xl grid-cols-2 gap-x-5 gap-y-6 sm:gap-x-8 md:grid-cols-3">
      {facts.map(([name, value, note]) => (
        <div key={name}>
          <dt className="font-bold">{name}</dt>
          <dd>
            <span
              className={cn(
                "block font-heading leading-tight font-bold",
                value === "not available"
                  ? "text-xl text-muted-foreground"
                  : "text-2xl sm:text-3xl"
              )}
            >
              {value}
            </span>
            <span className="block text-base leading-snug text-muted-foreground">
              {note}
            </span>
          </dd>
        </div>
      ))}
    </dl>
  )
}

// The system is in ink. The comparisons are in pencil, told apart by their dashes.
const LINES = {
  system: {
    stroke: "var(--foreground)",
    strokeWidth: 3,
    strokeDasharray: undefined,
  },
  hold_all: {
    stroke: "var(--noview)",
    strokeWidth: 2,
    strokeDasharray: undefined,
  },
  carry_only: {
    stroke: "var(--noview)",
    strokeWidth: 2,
    strokeDasharray: "9 5",
  },
  trend_only: {
    stroke: "var(--noview)",
    strokeWidth: 2,
    strokeDasharray: "2 4",
  },
} as const

const axis = {
  tickLine: false,
  axisLine: { stroke: "var(--noview)" },
  tickMargin: 8,
}

function Sample({ id }: { id: keyof typeof LINES }) {
  return (
    <svg viewBox="0 0 40 8" aria-hidden="true" className="h-2 w-10 shrink-0">
      <line x1="0" x2="40" y1="4" y2="4" {...LINES[id]} />
    </svg>
  )
}

function Balance({ equity }: { equity: Equity }) {
  const rows = equity.dates.map((day, i) => ({
    day,
    system: equity.system[i],
    hold_all: equity.hold_all?.[i],
    carry_only: equity.carry_only?.[i],
    trend_only: equity.trend_only?.[i],
  }))
  const verdict = versusSimple(equity)
  const ticks = niceTicks(COMPARISONS.flatMap((c) => equity[c.id] ?? []))
  return (
    <Part title="Balance against three simple choices">
      <p className="max-w-[42rem]">
        All four start with {money(equity.system.find((v) => v !== null))} on
        the same day. {verdict}
      </p>
      <ChartContainer
        config={{}}
        role="group"
        aria-label={`Line chart of four balances. ${COMPARISONS.map((c) => `${c.name} ends at ${money(lastValue(equity[c.id] ?? []))}`).join(". ")}.`}
        className="mt-4 aspect-auto h-72 w-full text-sm sm:h-88"
      >
        <LineChart
          data={rows}
          margin={{ top: 8, right: 8, bottom: 4, left: 0 }}
        >
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis
            dataKey="day"
            ticks={yearTicks(equity.dates)}
            tickFormatter={(d: string) => d.slice(0, 4)}
            interval="preserveStart"
            {...axis}
          />
          <YAxis
            domain={[ticks[0], ticks[ticks.length - 1]]}
            ticks={ticks}
            width={64}
            tickFormatter={(v: number) => `$${(v / 1e6).toFixed(2)}m`}
            {...axis}
            axisLine={false}
          />
          <ChartTooltip
            isAnimationActive={false}
            cursor={{ stroke: "var(--foreground)", strokeWidth: 1 }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <Tip title={date(String(label))}>
                  {COMPARISONS.map((c) => {
                    const row = payload[0].payload as Record<string, Num>
                    return (
                      <TipRow key={c.id} value={money(row[c.id])}>
                        <Sample id={c.id} />
                        {c.name}
                      </TipRow>
                    )
                  })}
                </Tip>
              ) : null
            }
          />
          {/* The system is drawn last, so it is on top. */}
          {[...COMPARISONS].reverse().map((c) => (
            <Line
              key={c.id}
              dataKey={c.id}
              type="linear"
              dot={false}
              activeDot={c.id === "system" ? { r: 5 } : false}
              isAnimationActive={false}
              {...LINES[c.id]}
            />
          ))}
        </LineChart>
      </ChartContainer>
      <ul className="mt-4 grid max-w-4xl gap-x-8 gap-y-3 sm:grid-cols-2">
        {COMPARISONS.map((c) => (
          <li key={c.id} className="flex items-start gap-3 leading-snug">
            <span className="mt-2">
              <Sample id={c.id} />
            </span>
            <span className="flex-1">
              <strong>{c.name}</strong>
              <span className="block text-base leading-snug text-muted-foreground">
                {c.about}
              </span>
            </span>
            <span className="font-mono">
              {signedPercent(change(equity[c.id] ?? []))}
            </span>
          </li>
        ))}
      </ul>
    </Part>
  )
}

function Tip({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-input bg-popover px-3 py-2 text-base leading-6 text-foreground shadow-xl shadow-black/40">
      <p className="font-bold">{title}</p>
      {children}
    </div>
  )
}

function TipRow({ value, children }: { value: string; children: ReactNode }) {
  return (
    <p className="flex items-center gap-2">
      {children}
      <span className="ml-auto pl-4 font-mono">{value}</span>
    </p>
  )
}

function Drawdown({
  equity,
  summary,
}: {
  equity: Equity
  summary: Summary | null
}) {
  const rows = equity.dates.map((day, i) => ({ day, fall: equity.drawdown[i] }))
  const worst =
    summary?.largest_drawdown ??
    Math.min(0, ...equity.drawdown.filter((v): v is number => v !== null))
  const ticks = niceTicks([Math.min(-0.02, worst), 0], 5)
  return (
    <Part title="How far below its best">
      <p className="max-w-[42rem]">
        {worst === 0
          ? "The balance never fell below its highest point."
          : `At its worst the balance was ${percent(Math.abs(worst))} below its highest point. At 6% the system halves its positions. At 12% it closes them.`}
      </p>
      <Fold title="Show the chart">
        <ChartContainer
          config={{}}
          role="group"
          aria-label={`Area chart of the fall from the highest balance. The largest fall is ${percent(Math.abs(worst))}.`}
          className="mt-4 aspect-auto h-52 w-full text-sm"
        >
          <AreaChart
            data={rows}
            margin={{ top: 8, right: 8, bottom: 4, left: 0 }}
          >
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis
              dataKey="day"
              ticks={yearTicks(equity.dates)}
              tickFormatter={(d: string) => d.slice(0, 4)}
              interval="preserveStart"
              {...axis}
            />
            <YAxis
              domain={[ticks[0], 0]}
              ticks={ticks}
              width={64}
              tickFormatter={(v: number) =>
                percent(
                  v,
                  ticks.every((t) =>
                    Number.isInteger(Math.round(t * 1e6) / 1e4)
                  )
                    ? 0
                    : 1
                )
              }
              {...axis}
              axisLine={false}
            />
            <ChartTooltip
              isAnimationActive={false}
              cursor={{ stroke: "var(--foreground)", strokeWidth: 1 }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <Tip title={date(String(label))}>
                    {percent((payload[0].payload as { fall: Num }).fall)} from
                    the best
                  </Tip>
                ) : null
              }
            />
            <Area
              dataKey="fall"
              type="linear"
              stroke="var(--foreground)"
              strokeWidth={1.5}
              fill="var(--foreground)"
              fillOpacity={0.12}
              isAnimationActive={false}
            />
            {[
              [-0.06, "halve at 6%"],
              [-0.12, "close at 12%"],
            ].map(([y, label]) => (
              <ReferenceLine
                key={label}
                y={y}
                stroke="var(--noview)"
                strokeWidth={1.5}
                strokeDasharray="6 4"
                label={{
                  value: label,
                  position: "insideBottomLeft",
                  fill: "var(--foreground)",
                  stroke: "var(--background)",
                  strokeWidth: 4,
                  paintOrder: "stroke",
                  fontSize: 15,
                }}
              />
            ))}
          </AreaChart>
        </ChartContainer>
      </Fold>
    </Part>
  )
}

const MARKS: Record<
  MonthMark,
  { word: string; className: string; path: ReactNode }
> = {
  hit: {
    word: "Reached the target",
    className: "text-for",
    path: <circle cx="8" cy="8" r="6.5" fill="currentColor" />,
  },
  short: {
    word: "No loss, but below the target",
    className: "text-for",
    path: (
      <circle
        cx="8"
        cy="8"
        r="5.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
    ),
  },
  lost: {
    word: "Lost money",
    className: "text-against",
    path: <path d="M8 14 1.5 3h13Z" fill="currentColor" />,
  },
  none: {
    word: "No data",
    className: "text-noview",
    path: <path d="M4 8h8" stroke="currentColor" strokeWidth="2" />,
  },
}

function MonthShape({ mark }: { mark: MonthMark }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={cn(
        "inline-block size-3.5 shrink-0 sm:size-4",
        MARKS[mark].className
      )}
    >
      {MARKS[mark].path}
    </svg>
  )
}

function describe(m: Month): string {
  return `${month(m.month)}: ${signedPercent(m.return, 2)}, ${MARKS[monthMark(m)].word.toLowerCase()}`
}

function Months({
  from,
  summary,
}: {
  from: Loaded<Month[]>
  summary: Summary | null
}) {
  const [shown, setShown] = useState<Month | null>(null)
  const target = summary?.target_monthly ?? 0.0033
  return (
    <Part title="Months against the target">
      <Await from={from} what="the months" height={360}>
        {(months) => {
          if (months.length === 0)
            return (
              <Nothing title="No months on file">
                There is no full month to show.
              </Nothing>
            )
          const hits = months.filter((m) => m.hit).length
          return (
            <>
              <p className="max-w-[42rem]">
                {count(hits)} of {count(months.length)} months (
                {percent(hits / months.length, 0)}) reached{" "}
                {signedPercent(target, 2)}. The target never changes a trade. It
                was set for bigger swings than this system takes, so it was
                close to out of reach from the start.
              </p>
              <Fold title="Show every month">
                <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-base">
                  {(["hit", "short", "lost"] as const).map((mark) => (
                    <li key={mark} className="flex items-center gap-2">
                      <MonthShape mark={mark} />
                      {MARKS[mark].word}
                    </li>
                  ))}
                </ul>
                <table
                  className="mt-3 w-full max-w-4xl table-fixed border-collapse"
                  onMouseLeave={() => setShown(null)}
                >
                  <caption className="sr-only">
                    Return for each month, and whether it reached the target
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col" className="w-11 sm:w-14">
                        <span className="sr-only">Year</span>
                      </th>
                      {monthNames.map((name, i) => (
                        <th
                          key={name}
                          scope="col"
                          className="py-1 text-center text-base font-normal text-muted-foreground"
                        >
                          <span aria-hidden="true" className="md:hidden">
                            {monthLetters[i]}
                          </span>
                          <span className="sr-only md:not-sr-only">{name}</span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {calendar(months).map((row) => (
                      <tr key={row.year}>
                        <th
                          scope="row"
                          className="text-left font-mono text-base font-normal"
                        >
                          {row.year}
                        </th>
                        {row.months.map((m, i) => (
                          <td
                            key={i}
                            onMouseEnter={() => setShown(m ?? null)}
                            onClick={() => setShown(m ?? null)}
                            className={cn(
                              "h-7 border border-border bg-background p-0 text-center align-middle leading-none md:h-12",
                              m && m === shown && "bg-muted"
                            )}
                          >
                            {m && (
                              <>
                                <MonthShape mark={monthMark(m)} />
                                <span
                                  aria-hidden="true"
                                  className="mt-1 hidden font-mono text-sm md:block"
                                >
                                  {m.return === null
                                    ? ""
                                    : signedPercent(m.return).replace("%", "")}
                                </span>
                                <span className="sr-only">{describe(m)}</span>
                              </>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p
                  aria-hidden="true"
                  className="mt-2 min-h-7 text-base text-muted-foreground"
                >
                  {shown ? (
                    describe(shown)
                  ) : (
                    <span className="md:hidden">
                      Tap a month to read its number.
                    </span>
                  )}
                  {!shown && (
                    <span className="hidden md:inline">
                      Numbers are percent for the month.
                    </span>
                  )}
                </p>
              </Fold>
            </>
          )
        }}
      </Await>
    </Part>
  )
}

/** Plain bars from a shared zero line. Values below zero go left. */
function Bars({
  rows,
}: {
  rows: { name: string; value: Num; text: string; strong?: boolean }[]
}) {
  const values = rows.map((r) => r.value ?? 0)
  const low = Math.min(0, ...values)
  const high = Math.max(0, ...values)
  const span = high - low || 1
  const zero = (-low / span) * 100
  return (
    <dl className="mt-4 max-w-3xl">
      {rows.map((r) => {
        const width = (Math.abs(r.value ?? 0) / span) * 100
        const below = (r.value ?? 0) < 0
        return (
          <div
            key={r.name}
            className="grid grid-cols-[1fr_auto] items-center gap-x-4 border-b border-border py-2.5 sm:grid-cols-[13rem_1fr_8.5rem]"
          >
            <dt className={cn("leading-snug", r.strong && "font-bold")}>
              {r.name}
            </dt>
            <dd
              className={cn(
                "text-right font-mono whitespace-nowrap sm:order-3",
                r.strong && "font-bold"
              )}
            >
              {r.text}
            </dd>
            <dd
              aria-hidden="true"
              className="relative col-span-2 mt-1.5 h-4 sm:order-2 sm:col-span-1 sm:mt-0"
            >
              <span
                className="absolute -inset-y-1 w-px bg-foreground"
                style={{ left: `${zero}%` }}
              />
              <span
                className={cn(
                  "absolute inset-y-0",
                  below ? "rounded-l-lg" : "rounded-r-lg",
                  r.strong ? "bg-foreground" : "bg-noview"
                )}
                style={
                  below
                    ? { right: `${100 - zero}%`, width: `${width}%` }
                    : { left: `${zero}%`, width: `${width}%` }
                }
              />
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

function Costs({ s }: { s: Summary }) {
  const survives = s.cost_check.find((c) => c.multiple === 2)?.total_return
  return (
    <Part title="What if trading cost more?">
      <p className="max-w-[42rem]">
        Real costs are a guess, so the whole test is run again at other prices.
        {typeof survives === "number" &&
          (survives > 0
            ? " At twice the cost it still ends above zero."
            : " At twice the cost it ends at or below zero.")}
      </p>
      {s.cost_check.length === 0 ? (
        <p className="mt-2">The cost check has not been run.</p>
      ) : (
        <Fold title="Show the result at each cost">
          <Bars
            rows={s.cost_check.map((c) => ({
              name:
                c.multiple === 0
                  ? "No costs"
                  : c.multiple === 1
                    ? "Our costs"
                    : `${c.multiple} times our costs`,
              value: c.total_return,
              text: signedPercent(c.total_return),
              strong: c.multiple === 1,
            }))}
          />
        </Fold>
      )}
    </Part>
  )
}

function Losses({ s }: { s: Summary }) {
  return (
    <Part title="Planned loss and real loss on one trade">
      <p className="max-w-[42rem]">{lossNote(s)}</p>
      <Fold title="Show the three losses">
        <Bars
          rows={[
            {
              name: "Planned, at the stop",
              value: s.planned_trade_loss,
              text: percent(s.planned_trade_loss, 2),
            },
            {
              name: "Worst real loss",
              value: s.worst_trade_loss,
              text: percent(s.worst_trade_loss, 2),
              strong: true,
            },
            {
              name: "Stress loss, in a jump",
              value: s.stress_trade_loss,
              text: percent(s.stress_trade_loss, 2),
            },
          ]}
        />
        <p className="mt-2 text-base leading-6 text-muted-foreground">
          Share of the whole balance.
        </p>
      </Fold>
    </Part>
  )
}

function Claims({ s }: { s: Summary }) {
  const passed = s.claims.filter((c) => c.passed).length
  return (
    <Part title="Five claims, written down before any result">
      <p className="max-w-[42rem]">
        {s.claims.length === 0
          ? "The claims have not been checked yet."
          : `${count(passed)} of ${count(s.claims.length)} passed. A fail stays on the page.`}
      </p>
      <ol className="mt-4 max-w-4xl border-t border-border">
        {s.claims.map((c) => (
          <li
            key={c.id}
            className="grid grid-cols-[5.5rem_1fr] gap-x-4 border-b border-border py-3"
          >
            <span className="flex items-center gap-2 self-start font-bold">
              <PassMark passed={c.passed} />
              {c.passed === null ? "Open" : c.passed ? "Pass" : "Fail"}
            </span>
            <span className="leading-snug">
              <strong>{c.claim}</strong>
              <span className="mt-0.5 block text-base leading-6 text-muted-foreground">
                {c.detail}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </Part>
  )
}
