import { memo } from "react"
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import { niceTicks } from "@/lib/results"
import { luckOf } from "./luck"
import type { Try } from "./session"
import { score } from "./words"
import { noUprightLines } from "../grid"
import { Later } from "../later"

const axis = { tickLine: false, tickMargin: 8 }
/** Room for this many tries from the start, so the first ones do not jump around. */
const LEAST = 10

function wholeTicks(last: number) {
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find(
    (n) => last / n <= 8
  )
  const every = step ?? Math.ceil(last / 8)
  return [
    1,
    ...Array.from({ length: Math.floor(last / every) }, (_, i) =>
      Math.round((i + 1) * every)
    ).filter((n) => n > 1),
  ]
}

interface Row {
  n: number
  mark?: number
  score?: number
  after?: boolean
}

/** A filled dot is a try made before the final years were opened, an open dot one made after. */
function Dot({ cx, cy, payload }: { cx?: number; cy?: number; payload?: Row }) {
  if (cx === undefined || cy === undefined || payload?.score === undefined)
    return null
  return (
    <circle
      cx={cx}
      cy={cy}
      r={4}
      strokeWidth={2}
      stroke="var(--pen)"
      fill={payload.after ? "var(--panel)" : "var(--pen)"}
    />
  )
}

/** Every try in order, and the mark that rises with their number. */
export const LuckChart = memo(function LuckChart({
  tries,
  days,
}: {
  tries: Try[]
  days: number
}) {
  const last = Math.max(LEAST, tries.length)
  const rows: Row[] = Array.from({ length: last }, (_, i) => ({
    n: i + 1,
    mark: luckOf(i + 1, days).mark ?? undefined,
    score: tries[i]?.score,
    after: tries[i]?.after,
  }))
  const ticks = niceTicks(rows.flatMap((r) => [r.mark ?? 0, r.score ?? 0]))
  return (
    <Later what="the chart of your tries" className="h-60">
      <ChartContainer
        config={{}}
        role="group"
        aria-label="Chart of the score of every try in order, with the mark that the best of so many lucky systems would reach. The list gives the scores."
        className="aspect-auto h-60 w-full text-sm"
      >
        <ComposedChart
          accessibilityLayer={false}
          data={rows}
          margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
        >
          <CartesianGrid {...noUprightLines} stroke="var(--grid)" />
          <XAxis
            interval={0}
            dataKey="n"
            type="number"
            domain={[1, last]}
            ticks={wholeTicks(last)}
            padding={{ left: 8, right: 8 }}
            axisLine={{ stroke: "var(--rule)" }}
            {...axis}
          />
          <YAxis
            domain={[ticks[0], ticks[ticks.length - 1]]}
            ticks={ticks}
            tickFormatter={score}
            width={48}
            interval={0}
            axisLine={false}
            {...axis}
          />
          <ReferenceLine y={0} stroke="var(--pencil)" />
          <ChartTooltip
            isAnimationActive={false}
            cursor={{ stroke: "var(--pencil)" }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as Row | undefined
              return active && row ? (
                <div className="rounded-lg border border-input bg-popover px-3 py-2 text-sm leading-5 text-foreground">
                  <p className="font-semibold">Try {row.n}</p>
                  {row.score !== undefined && <p>Scored {score(row.score)}</p>}
                  {row.mark !== undefined && (
                    <p>Mark for luck {score(row.mark)}</p>
                  )}
                </div>
              ) : null
            }}
          />
          <Line
            dataKey="mark"
            type="linear"
            stroke="var(--foreground)"
            strokeWidth={1.75}
            strokeDasharray="5 4"
            dot={false}
            activeDot={false}
            isAnimationActive={false}
          />
          <Line
            dataKey="score"
            stroke="none"
            dot={<Dot />}
            activeDot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ChartContainer>
    </Later>
  )
})
