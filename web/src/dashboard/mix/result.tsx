import { memo, type ReactNode } from "react"
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"
import { PERIOD_NAMES } from "@/components/footer"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import { date, percent, signedPercent } from "@/lib/format"
import { niceTicks, yearTicks } from "@/lib/results"
import type { Period } from "@/lib/types"
import { cn } from "@/lib/utils"
import type { Numbers } from "./data"
import { noUprightLines } from "../grid"
import { Later } from "../later"

export interface Run {
  id: "pick" | "ours" | "equal"
  name: string
  balance: number[]
  numbers: Numbers
}

const LINES = {
  ours: { stroke: "var(--foreground)", strokeWidth: 1.5 },
  equal: { stroke: "var(--series)", strokeWidth: 1.75, strokeDasharray: "5 4" },
  pick: { stroke: "var(--pen)", strokeWidth: 2.25 },
} as const

const LineMark = ({ id }: { id: Run["id"] }) => (
  <svg viewBox="0 0 20 8" aria-hidden="true" className="h-2 w-5 shrink-0">
    <path d="M0 4H20" {...LINES[id]} />
  </svg>
)

export const gain = (x: number) =>
  x > 0 ? "text-for" : x < 0 ? "text-against" : ""

const ROWS: {
  name: string
  show: (n: Numbers) => string
  note?: (n: Numbers) => string
  colour?: (n: Numbers) => string
}[] = [
  {
    name: "Return",
    show: (n) => signedPercent(n.total),
    colour: (n) => gain(n.total),
  },
  { name: "Yearly swing", show: (n) => percent(n.swing) },
  { name: "Largest fall, read weekly", show: (n) => percent(n.fall) },
  {
    name: "Worst year",
    show: (n) => signedPercent(n.worst_year[1]),
    note: (n) => String(n.worst_year[0]),
    colour: (n) => gain(n.worst_year[1]),
  },
]

export function PeriodPanel({
  period,
  dates,
  runs,
  drawn,
  ticks,
  children,
}: {
  period: Period
  dates: string[]
  /** The visitor's pick, our system, equal parts. Null while these years are closed. */
  runs: Run[] | null
  /** The same for the chart, which may be a moment late. */
  drawn: Run[] | null
  /** Both periods share one scale. */
  ticks: number[]
  /** Under the table, or in its place while these years are closed. */
  children?: ReactNode
}) {
  const id = `period-${period}`
  return (
    <section
      aria-labelledby={id}
      className={cn(
        "flex h-full min-w-0 flex-col p-4",
        // One height on a phone, open or closed, so the parts below it stay in place.
        period === "final" && "max-md:min-h-[48rem]"
      )}
    >
      <h2
        id={id}
        tabIndex={-1}
        className="flex flex-wrap items-baseline gap-x-3 text-lg leading-6 outline-none"
      >
        {PERIOD_NAMES[period]}
        <span className="text-base font-normal tracking-normal text-muted-foreground">
          {dates[0].slice(0, 4)} to {dates[dates.length - 1].slice(0, 4)}
        </span>
      </h2>
      {runs && (
        <>
          <table
            aria-labelledby={id}
            className="mt-3 w-full table-fixed text-base"
          >
            <thead>
              <tr className="align-bottom">
                <td className="w-[27%]" />
                {runs.map((run) => (
                  <th
                    key={run.id}
                    scope="col"
                    className="h-14 pb-2 pl-2 text-right text-sm leading-4.5 font-medium"
                  >
                    <span className="mb-1 flex justify-end">
                      <LineMark id={run.id} />
                    </span>
                    {run.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.name} className="border-t border-border">
                  <th
                    scope="row"
                    className="py-2 text-left leading-5 font-normal text-muted-foreground"
                  >
                    {row.name}
                  </th>
                  {runs.map(({ id, numbers: n }) => (
                    <td
                      key={id}
                      className={cn(
                        "py-2 pl-2 text-right whitespace-nowrap",
                        id === "pick" &&
                          "text-lg font-semibold split:max-roomy:text-base",
                        row.colour?.(n)
                      )}
                    >
                      {row.show(n)}
                      {row.note && (
                        <span className="block text-sm leading-4 font-normal text-muted-foreground">
                          {row.note(n)}
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {children}
          {/* The chart takes the height that is left, and never holds the panel open. */}
          <div className="relative mt-4 min-h-60 grow sm:min-h-72">
            <BalanceChart
              period={period}
              dates={dates}
              runs={drawn ?? runs}
              ticks={ticks}
            />
          </div>
        </>
      )}
      {!runs && children}
    </section>
  )
}

const time = (day: string) => Date.parse(day)
const axis = { tickLine: false, tickMargin: 8 }

const BalanceChart = memo(function BalanceChart({
  period,
  dates,
  runs,
  ticks,
}: {
  period: Period
  dates: string[]
  runs: Run[]
  ticks: number[]
}) {
  const rows = dates.map((day, i) => ({
    day: time(day),
    ...Object.fromEntries(runs.map((run) => [run.id, run.balance[i] - 1])),
  }))
  return (
    <Later what="the balance chart" className="absolute inset-0 h-full">
      <ChartContainer
        config={{}}
        role="group"
        aria-label={`Line chart of the gain or loss since the start, ${PERIOD_NAMES[period]}. The table above gives the numbers.`}
        className="absolute inset-0 aspect-auto h-full w-full text-sm"
      >
        <LineChart
          accessibilityLayer={false}
          data={rows}
          margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
        >
          <CartesianGrid {...noUprightLines} stroke="var(--grid)" />
          <XAxis
            interval={0}
            dataKey="day"
            type="number"
            domain={["dataMin", "dataMax"]}
            ticks={yearTicks(dates).map(time)}
            tickFormatter={(ms: number) =>
              String(new Date(ms).getUTCFullYear())
            }
            axisLine={{ stroke: "var(--rule)" }}
            {...axis}
          />
          <YAxis
            domain={[ticks[0], ticks[ticks.length - 1]]}
            ticks={ticks}
            width={48}
            interval={0}
            tickFormatter={(v: number) => signedPercent(v, 0)}
            axisLine={false}
            {...axis}
          />
          <ReferenceLine y={0} stroke="var(--pencil)" />
          <ChartTooltip
            isAnimationActive={false}
            cursor={{ stroke: "var(--pencil)" }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <div className="rounded-lg border border-input bg-popover px-3 py-2 text-sm leading-5 text-foreground">
                  <p className="font-semibold">
                    {date(new Date(Number(label)).toISOString().slice(0, 10))}
                  </p>
                  {runs.map((run) => (
                    <p key={run.id} className="flex items-center gap-2">
                      <LineMark id={run.id} />
                      <span className="grow pr-4">{run.name}</span>
                      {signedPercent(
                        (payload[0].payload as Record<string, number>)[run.id]
                      )}
                    </p>
                  ))}
                </div>
              ) : null
            }
          />
          {(["ours", "equal", "pick"] as const).map((id) => (
            <Line
              key={id}
              dataKey={id}
              type="linear"
              {...LINES[id]}
              dot={false}
              activeDot={{ r: 3 }}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ChartContainer>
    </Later>
  )
})

/** One scale that covers every line in both periods. */
export const sharedTicks = (all: Run[][]) =>
  niceTicks(
    all.flatMap((runs) =>
      runs.flatMap(({ balance }) => [
        Math.min(...balance) - 1,
        Math.max(...balance) - 1,
      ])
    )
  )
