import { memo } from "react"
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import { date, money } from "@/lib/format"
import { niceTicks, yearTicks } from "@/lib/results"
import { START_BALANCE, type Run } from "./engine"
import type { Market } from "./pack"
import { noUprightLines } from "../grid"
import { Later } from "../later"

export const LINES = {
  ours: { stroke: "var(--foreground)", strokeWidth: 1.5 },
  yours: { stroke: "var(--pen)", strokeWidth: 2.25 },
} as const

export const LineMark = ({ id }: { id: keyof typeof LINES }) => (
  <svg viewBox="0 0 20 8" aria-hidden="true" className="h-2 w-5 shrink-0">
    <path d="M0 4H20" {...LINES[id]} />
  </svg>
)

const axis = { tickLine: false, tickMargin: 8 }
const time = (day: string) => Date.parse(day)
const millions = (x: number) => `$${(x / 1e6).toFixed(2)}M`

/** Both balances, one point a week. The table beside it has the numbers. */
export const BalanceChart = memo(function BalanceChart({
  market,
  yours,
  ours,
  name,
  years,
  retired,
}: {
  market: Market
  yours: Run
  ours: Run
  name: string
  years: string
  retired: string | null
}) {
  const last = yours.equity.length - 1
  const rows = []
  for (let i = 0; i <= last; i += i + 5 > last && i < last ? last - i : 5)
    rows.push({
      day: time(market.dates[yours.first + i]),
      yours: yours.equity[i],
      ours: ours.equity[i],
    })
  const ticks = niceTicks([
    START_BALANCE,
    ...rows.flatMap((row) => [row.yours, row.ours]),
  ])
  return (
    <Later what="the balance chart" className="h-72 split:h-84">
      <ChartContainer
        config={{}}
        role="group"
        aria-label={`Line chart of two balances, ${years}: ${name} and our system. The table gives the numbers.`}
        className="aspect-auto h-72 w-full text-sm split:h-84"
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
            ticks={yearTicks(market.dates.slice(yours.first, yours.stop)).map(
              time
            )}
            tickFormatter={(ms: number) =>
              String(new Date(ms).getUTCFullYear())
            }
            axisLine={{ stroke: "var(--rule)" }}
            {...axis}
          />
          <YAxis
            domain={[ticks[0], ticks[ticks.length - 1]]}
            ticks={ticks}
            width={64}
            interval={0}
            tickFormatter={millions}
            axisLine={false}
            {...axis}
          />
          <ReferenceLine y={START_BALANCE} stroke="var(--pencil)" />
          {retired && (
            <ReferenceLine
              x={time(retired)}
              stroke="var(--against)"
              strokeDasharray="4 3"
              label={{
                value: "Stopped for good",
                position: "insideTopLeft",
                fill: "var(--against)",
                fontSize: 13,
              }}
            />
          )}
          <ChartTooltip
            isAnimationActive={false}
            cursor={{ stroke: "var(--pencil)" }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <div className="rounded-lg border border-input bg-popover px-3 py-2 text-sm leading-5 text-foreground">
                  <p className="font-semibold">
                    {date(new Date(Number(label)).toISOString().slice(0, 10))}
                  </p>
                  {(["yours", "ours"] as const).map((id) => (
                    <p key={id} className="flex items-center gap-2">
                      <LineMark id={id} />
                      <span className="grow pr-4">
                        {id === "yours" ? "Yours" : "Ours"}
                      </span>
                      {money(
                        (payload[0].payload as Record<string, number>)[id]
                      )}
                    </p>
                  ))}
                </div>
              ) : null
            }
          />
          {(["ours", "yours"] as const).map((id) => (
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
