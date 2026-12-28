import { useMemo, type MouseEvent } from "react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"
import { Diamond, Key, Square } from "@/components/marks"
import { Button } from "@/components/ui/button"
import { ChartContainer } from "@/components/ui/chart"
import { Slider } from "@/components/ui/slider"
import { count, date, percent, signedPercent } from "@/lib/format"
import { niceTicks } from "@/lib/results"
import { smallestAt, stretches, type Day } from "./sums"
import { plainPercent } from "./words"
import { noUprightLines } from "../grid"
import { Later } from "../later"

const LEFT = 60
const RIGHT = 12

/** What the same moves would have done to the positions of every other day. */
export function EveryDay({
  days,
  costs,
  at,
  limit,
  go,
  drag,
}: {
  days: Day[]
  costs: number[]
  at: number
  /** The daily loss limit. */
  limit: number
  go: (at: number) => void
  drag: (at: number) => void
}) {
  const points = useMemo(() => stretches(costs, 420), [costs])
  const worst = useMemo(() => smallestAt(costs), [costs])
  const over = useMemo(
    () => costs.filter((c) => c <= -limit).length,
    [costs, limit]
  )
  const januaries = useMemo(
    () =>
      // At most six, so that they fit a phone. The chart need not measure them then, and
      // measuring made the first picture slow.
      days
        .flatMap(({ date }, i) =>
          i && date.slice(0, 4) !== days[i - 1].date.slice(0, 4) ? [i] : []
        )
        .filter((_, i, all) => i % Math.ceil(all.length / 6) === 0),
    [days]
  )
  // The axis always holds the limit, so an empty chart keeps its shape.
  const ticks = niceTicks([costs[worst], -limit, limit, Math.max(...costs)], 6)
  const size = Math.ceil(costs.length / points.length)
  const none = costs[worst] >= 0
  const last = days.length - 1

  function press(event: MouseEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const place = (event.clientX - box.left - LEFT) / (box.width - LEFT - RIGHT)
    const i = Math.round(Math.max(0, Math.min(1, place)) * last)
    go(points[Math.min(points.length - 1, Math.floor(i / size))].day)
  }

  return (
    <section aria-labelledby="every-day">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-2">
        <div>
          <h2 id="every-day" className="text-lg leading-6">
            The same move on every day
          </h2>
          <p className="mt-1 min-h-10 max-w-[46rem] text-base leading-5.5 sm:min-h-0">
            {none ? (
              <>No day of these years would have lost money.</>
            ) : (
              <>
                The worst day was {date(days[worst].date)}:{" "}
                <strong>{signedPercent(costs[worst], 2)}</strong>. On{" "}
                {count(over)} of {count(costs.length)} days it would have cost{" "}
                {plainPercent(limit)} or more.
              </>
            )}
          </p>
        </div>
        <Button
          variant="outline"
          className="font-medium"
          disabled={none || worst === at}
          onClick={() => go(worst)}
        >
          Go to the worst day
        </Button>
      </div>
      <div className="mt-3 cursor-pointer" onClick={press}>
        <Later what="the result on every day" className="h-56">
          <ChartContainer
            config={{}}
            role="img"
            aria-label={`Result of the same move on ${count(costs.length)} days, as a share of the balance. On ${date(days[at].date)} it is ${signedPercent(costs[at], 2)}.`}
            className="pointer-events-none aspect-auto h-56 w-full"
            initialDimension={{ width: 900, height: 224 }}
          >
            <AreaChart
              accessibilityLayer={false}
              data={points}
              margin={{ top: 12, right: RIGHT, bottom: 0, left: 0 }}
            >
              <CartesianGrid {...noUprightLines} stroke="var(--grid)" />
              <XAxis
                interval={0}
                dataKey="day"
                type="number"
                domain={[0, last]}
                ticks={januaries}
                tickFormatter={(i: number) => days[i]?.date.slice(0, 4) ?? ""}
                tickLine={false}
                axisLine={false}
                height={24}
              />
              <YAxis
                interval={0}
                width={LEFT}
                tickFormatter={(x: number) => signedPercent(x)}
                tickLine={false}
                axisLine={false}
                ticks={ticks}
                domain={[ticks[0], ticks[ticks.length - 1]]}
              />
              <Area
                dataKey="high"
                baseValue={0}
                stroke="none"
                fill="var(--for)"
                fillOpacity={1}
                isAnimationActive={false}
              />
              <Area
                dataKey="low"
                baseValue={0}
                stroke="none"
                fill="var(--against)"
                fillOpacity={1}
                isAnimationActive={false}
              />
              <ReferenceLine y={0} stroke="var(--rule)" />
              <ReferenceLine
                y={-limit}
                stroke="var(--foreground)"
                strokeDasharray="3 4"
              />
              <ReferenceLine x={at} stroke="var(--pen)" strokeWidth={1.5} />
              {!none && (
                <ReferenceDot
                  x={worst}
                  y={costs[worst]}
                  shape={(p) => <Square {...p} />}
                />
              )}
              <ReferenceDot
                x={at}
                y={costs[at]}
                shape={(p) => <Diamond {...p} />}
              />
            </AreaChart>
          </ChartContainer>
        </Later>
      </div>
      <div style={{ marginLeft: LEFT, marginRight: RIGHT }}>
        <Slider
          label="Day"
          valueText={date(days[at].date)}
          min={0}
          max={last}
          step={1}
          largeStep={21}
          value={at}
          onValueChange={drag}
          onValueCommitted={go}
        />
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm leading-6 text-muted-foreground">
        <Key mark={<Diamond cx={12} cy={12} />}>
          The day you picked, {signedPercent(costs[at], 2)}
        </Key>
        <Key mark={<Square cx={12} cy={12} />}>The worst day</Key>
        <Key
          mark={
            <path
              d="M1 12H23"
              stroke="var(--foreground)"
              strokeWidth="2"
              strokeDasharray="3 4"
            />
          }
        >
          The {percent(limit)} loss limit for a day
        </Key>
        <li>Press the chart to go to a day. Red is a loss, green a gain.</li>
      </ul>
    </section>
  )
}
