import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  usePlotArea,
  XAxis,
  YAxis,
} from "recharts"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import { date, plural, signedMoney } from "@/lib/format"
import { niceTicks } from "@/lib/results"
import type { Bin, RunningPoint } from "./totals"
import { multiple, shortMoney } from "./words"
import { noUprightLines } from "../grid"
import { Later } from "../later"

const axis = { tickLine: false, axisLine: false, tickMargin: 6 } as const
const HEIGHT = "mt-2 aspect-auto h-44 w-full text-sm"

const isoOf = (time: number) => new Date(time).toISOString().slice(0, 10)

/** Whole multiples stand at the edges of the bars, where recharts puts no labels. */
function Edges({ bins }: { bins: Bin[] }) {
  const plot = usePlotArea()
  if (!plot) return null
  const low = bins[0].from
  const high = bins[bins.length - 1].to
  const x = (value: number) =>
    plot.x + ((value - low) / (high - low)) * plot.width
  const bottom = plot.y + plot.height
  const whole = []
  for (let v = Math.ceil(low); v <= high; v += 1) whole.push(v)
  return (
    <g>
      <line
        x1={x(-1)}
        x2={x(-1)}
        y1={plot.y}
        y2={bottom}
        stroke="var(--noview)"
        strokeDasharray="4 3"
      />
      <line
        x1={x(0)}
        x2={x(0)}
        y1={plot.y}
        y2={bottom}
        stroke="var(--noview)"
      />
      {whole.map((v) => (
        <text
          key={v}
          x={x(v)}
          y={bottom + 16}
          textAnchor="middle"
          fill="var(--muted-foreground)"
        >
          {v === 0 ? "0" : `${v > 0 ? "+" : "−"}${Math.abs(v)}×`}
        </text>
      ))}
    </g>
  )
}

function Tip({ lines }: { lines: string[] }) {
  return (
    <div className="rounded-lg border border-input bg-raised px-2.5 py-1.5 text-sm leading-5 text-foreground">
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  )
}

export function Results({ bins }: { bins: Bin[] }) {
  const lost = bins.filter((b) => b.to <= 0).reduce((n, b) => n + b.count, 0)
  const over = bins.filter((b) => b.to <= -1).reduce((n, b) => n + b.count, 0)
  const all = bins.reduce((n, b) => n + b.count, 0)
  return (
    <figure>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="text-base">Trades by result</h2>
        <p className="text-sm text-muted-foreground">
          Dashes: the whole planned loss
        </p>
      </figcaption>
      <Later what="the results" className={HEIGHT}>
        <ChartContainer
          config={{}}
          role="group"
          aria-label={`Bar chart. ${plural(all, "trade")}: ${lost} on the losing side, ${over} of them lost the planned loss or more, and ${all - lost} on the winning side.`}
          className={HEIGHT}
        >
          <BarChart
            accessibilityLayer={false}
            data={bins}
            barCategoryGap={1}
            margin={{ top: 4, right: 12, bottom: 0, left: 0 }}
          >
            <CartesianGrid {...noUprightLines} stroke="var(--grid)" />
            <XAxis
              interval={0}
              dataKey="from"
              tick={false}
              height={22}
              {...axis}
            />
            <YAxis
              interval={0}
              allowDecimals={false}
              width={34}
              tickCount={4}
              {...axis}
            />
            <ChartTooltip
              cursor={{ fill: "var(--raised)" }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const bin = payload?.[0]?.payload as Bin | undefined
                if (!active || !bin) return null
                return (
                  <Tip
                    lines={[
                      plural(bin.count, "trade"),
                      `${multiple(bin.from)} to ${multiple(bin.to)}`,
                    ]}
                  />
                )
              }}
            />
            <Bar dataKey="count" isAnimationActive={false}>
              {bins.map((bin) => (
                <Cell
                  key={bin.from}
                  fill={bin.from < 0 ? "var(--against)" : "var(--for)"}
                />
              ))}
            </Bar>
            <Edges bins={bins} />
          </BarChart>
        </ChartContainer>
      </Later>
    </figure>
  )
}

export function Running({
  points,
  filtered,
}: {
  points: RunningPoint[]
  filtered: boolean
}) {
  const first = points[0]
  const last = points[points.length - 1]
  const ticks = niceTicks(
    points.flatMap((p) => (filtered ? [p.all, p.matching] : [p.all])),
    5
  )
  const years = []
  const from = new Date(first.time).getUTCFullYear()
  const to = new Date(last.time).getUTCFullYear()
  for (let year = from + 1; year <= to; year += 2)
    years.push(Date.UTC(year, 0, 1))
  return (
    <figure>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="text-base">Running total by closing day</h2>
        <p
          className={`flex gap-4 text-sm text-muted-foreground ${filtered ? "" : "invisible"}`}
        >
          <Mark colour="var(--foreground)">These trades</Mark>
          <Mark colour="var(--noview)">All trades</Mark>
        </p>
      </figcaption>
      <Later what="the running total" className={HEIGHT}>
        <ChartContainer
          config={{}}
          role="group"
          aria-label={`Line chart. ${filtered ? `The matching trades end at ${signedMoney(last.matching)}. ` : ""}All trades end at ${signedMoney(last.all)}.`}
          className={HEIGHT}
        >
          <LineChart
            accessibilityLayer={false}
            data={points}
            margin={{ top: 6, right: 12, bottom: 0, left: 0 }}
          >
            <CartesianGrid {...noUprightLines} stroke="var(--grid)" />
            <XAxis
              interval={0}
              dataKey="time"
              type="number"
              domain={[first.time, last.time]}
              ticks={years}
              tickFormatter={(t: number) => isoOf(t).slice(0, 4)}
              height={22}
              {...axis}
            />
            <YAxis
              domain={[ticks[0], ticks[ticks.length - 1]]}
              ticks={ticks}
              tickFormatter={shortMoney}
              width={62}
              interval={0}
              {...axis}
            />
            <ReferenceLine y={0} stroke="var(--noview)" />
            <ChartTooltip
              isAnimationActive={false}
              content={({ active, payload }) => {
                const point = payload?.[0]?.payload as RunningPoint | undefined
                if (!active || !point) return null
                const all = `All trades ${signedMoney(point.all)}`
                return (
                  <Tip
                    lines={[
                      date(isoOf(point.time)),
                      ...(filtered
                        ? [`These trades ${signedMoney(point.matching)}`]
                        : []),
                      all,
                    ]}
                  />
                )
              }}
            />
            {(filtered ? (["all", "matching"] as const) : ["all"]).map(
              (key) => (
                <Line
                  key={key}
                  dataKey={key}
                  type="stepAfter"
                  dot={false}
                  isAnimationActive={false}
                  stroke={
                    filtered && key === "all"
                      ? "var(--pencil)"
                      : "var(--foreground)"
                  }
                  strokeWidth={filtered && key === "all" ? 1.5 : 2}
                />
              )
            )}
          </LineChart>
        </ChartContainer>
      </Later>
    </figure>
  )
}

function Mark({ colour, children }: { colour: string; children: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="h-0.5 w-4" style={{ background: colour }} />
      {children}
    </span>
  )
}
