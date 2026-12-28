import { useState } from "react"
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"
import { Key, Square, type Point } from "@/components/marks"
import { Section } from "@/components/section"
import { Await, Nothing } from "@/components/states"
import { ChartContainer } from "@/components/ui/chart"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { load } from "@/lib/data"
import {
  betName,
  drillSentences,
  drillTitle,
  firedLines,
  firstPause,
  LIMITS,
  overall,
  untested,
} from "@/lib/fire-drill"
import { count, percent, signedPercent } from "@/lib/format"
import { niceTicks, yearTicks } from "@/lib/results"
import type { DrillSize, FireDrill as Drill, Period } from "@/lib/types"
import { useData } from "@/lib/use-data"

export function FireDrill({ period }: { period: Period }) {
  const data = useData(`fire-drill/${period}`, () => load.fireDrill(period))
  const drill = data.status === "ready" ? data.data : null
  return (
    <Section
      id="fire-drill"
      lines={[2, 1]}
      title={
        drill ? drillTitle(drill) : "We raised the bets to test the limits"
      }
      intro={
        <>
          <p>
            {drill && untested(drill)} We made every bet bigger, left the loss
            limits alone, and traded the same votes again.
          </p>
          <p className="mt-3">
            <strong>A system with bigger bets is not our system.</strong> This
            tests the limits, not the strategy.
          </p>
        </>
      }
      notes={
        drill
          ? [
              ["Bet sizes", count(drill.sizes.length)],
              ["Looked at after the result", "Yes"],
            ]
          : []
      }
    >
      <Await from={data} what="the bigger bets" height={[1564, 1291]}>
        {(d) =>
          d.sizes.length === 0 ? (
            <Nothing title="No bigger bets on file">
              There is nothing to compare for this period.
            </Nothing>
          ) : (
            // A new period opens on its own first pause.
            <PickASize key={period} d={d} />
          )
        }
      </Await>
    </Section>
  )
}

function PickASize({ d }: { d: Drill }) {
  const [times, setTimes] = useState(firstPause(d).times)
  const size = d.sizes.find((s) => s.times === times) ?? d.sizes[0]
  const most = overall(d)
  return (
    <div className="max-w-4xl">
      <p id="bet-size" className="font-bold">
        Bet size
      </p>
      <ToggleGroup
        variant="outline"
        aria-labelledby="bet-size"
        value={[String(times)]}
        onValueChange={([value]) => value && setTimes(Number(value))}
        className="mt-2 grid w-full grid-cols-5 sm:flex"
      >
        {d.sizes.map((s) => (
          <ToggleGroupItem
            key={s.times}
            value={String(s.times)}
            className="min-h-11 px-1 motion-reduce:transition-none sm:px-3"
          >
            {s.times === 1 ? "Ours" : `${s.times} times`}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <p role="status" className="mt-4 min-h-28 max-w-[42rem] sm:min-h-21">
        <strong>{drillSentences(size)[0]}</strong>{" "}
        {drillSentences(size).slice(1).join(" ")}
      </p>
      <WithAndWithout size={size} />
      <Falls d={d} size={size} />
      <WhatFired size={size} />
      <p className="mt-6 max-w-[42rem]">
        <strong>
          Over all {count(d.sizes.length)} bet sizes, the largest fall was{" "}
          {most.with} with the limits and {most.without} without them.
        </strong>
        {most.past &&
          ` Orders fill at the next fixing, so a fall can go past its line. The furthest went ${most.past} points past. A bigger jump could go further.`}
      </p>
      <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
        After a pause, the cut to half size and the pause measure from a new
        peak. So the whole fall can pass the pause line. We multiplied the size
        limits along with the bets. {d.label}
      </p>
    </div>
  )
}

// With the limits is in ink. Without them is in pencil, and dashed.
const LINES = {
  with: { stroke: "var(--foreground)", strokeWidth: 3 },
  without: {
    stroke: "var(--noview)",
    strokeWidth: 2,
    strokeDasharray: "7 4",
  },
} as const

const LIMIT_LINE = {
  stroke: "var(--against)",
  strokeWidth: 2,
  strokeDasharray: "2 4",
}

const RUNS = [
  ["with", "With the limits"],
  ["without", "Without them"],
] as const

/** The key to the chart below, with the fall and the return always side by side. */
function WithAndWithout({ size }: { size: DrillSize }) {
  return (
    <Table className="mt-4 max-w-2xl table-fixed">
      <caption className="sr-only">
        Largest fall and total return with {betName(size.times)}
      </caption>
      <TableHeader>
        <TableRow className="border-foreground/40">
          <TableHead className="w-[48%] pl-0">Loss limits</TableHead>
          <TableHead className="pr-0 pl-4 text-right whitespace-normal">
            Largest fall
          </TableHead>
          <TableHead className="pr-0 pl-4 text-right whitespace-normal">
            Total return
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {RUNS.map(([id, name]) => (
          <TableRow key={id}>
            <TableHead scope="row" className="py-2 pr-0 pl-0 align-middle">
              <span className="flex items-center gap-2">
                <svg
                  viewBox="0 0 32 8"
                  aria-hidden="true"
                  className="h-2 w-8 shrink-0"
                >
                  <line x1="0" x2="32" y1="4" y2="4" {...LINES[id]} />
                </svg>
                {name}
              </span>
            </TableHead>
            <TableCell className="px-0 py-2 text-right align-middle font-mono text-lg font-bold">
              {percent(Math.abs(size[id].largest_fall))}
            </TableCell>
            <TableCell className="px-0 py-2 text-right align-middle font-mono">
              {signedPercent(size[id].total_return)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

const axis = {
  tickLine: false,
  axisLine: { stroke: "var(--noview)" },
  tickMargin: 8,
}

const Stopped = ({ cx = 0, cy = 0 }: Point) => (
  <path
    d={`M${cx - 7} ${cy - 7}L${cx + 7} ${cy + 7}M${cx + 7} ${cy - 7}L${cx - 7} ${cy + 7}`}
    stroke="var(--foreground)"
    strokeWidth="4"
  />
)

function Falls({ d, size }: { d: Drill; size: DrillSize }) {
  const rows = d.months.map((month, i) => ({
    month,
    with: size.with.path[i],
    without: size.without.path[i],
  }))
  // One scale for every bet size, so that a bigger fall looks bigger.
  const ticks = niceTicks([0, ...d.sizes.map((s) => s.without.largest_fall)])
  const marks = size.fired
    .filter((f) => f.limit === "pause" || f.limit === "stop")
    .flatMap((f) => f.dates.map((day) => ({ limit: f.limit, day })))
  const lines = size.fired.filter(
    (f) => f.limit === "pause" || f.limit === "stop"
  )
  return (
    <figure className="mt-5">
      <figcaption className="text-base">
        Deepest fall from the highest balance, each month
      </figcaption>
      <ChartContainer
        config={{}}
        role="group"
        aria-label={`Line chart of the fall from the highest balance with ${betName(size.times)}. ${drillSentences(size)[0]}`}
        className="mt-2 aspect-auto h-64 w-full text-sm sm:h-80"
      >
        <LineChart
          data={rows}
          margin={{ top: 8, right: 8, bottom: 4, left: 0 }}
        >
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis
            dataKey="month"
            ticks={yearTicks(d.months)}
            tickFormatter={(m: string) => m.slice(0, 4)}
            interval="preserveStart"
            {...axis}
          />
          <YAxis
            domain={[ticks[0], 0]}
            ticks={ticks}
            width={52}
            tickFormatter={(v: number) => percent(v, 0)}
            {...axis}
            axisLine={false}
          />
          {(["without", "with"] as const).map((id) => (
            <Line
              key={id}
              dataKey={id}
              type="linear"
              dot={false}
              activeDot={false}
              isAnimationActive={false}
              {...LINES[id]}
            />
          ))}
          {lines.map((f) => (
            <ReferenceLine key={f.limit} y={-f.line} {...LIMIT_LINE} />
          ))}
          {marks.map(({ limit, day }) => {
            const month = day.slice(0, 7)
            return (
              <ReferenceDot
                key={day}
                x={month}
                y={size.with.path[d.months.indexOf(month)]}
                shape={limit === "stop" ? Stopped : Square}
              />
            )
          })}
        </LineChart>
      </ChartContainer>
      <ul className="mt-2 flex min-h-6 flex-wrap gap-x-6 gap-y-1 text-base leading-6">
        <Key mark={<path d="M0 12H24" {...LIMIT_LINE} />}>
          {lines
            .map((f) => `${f.limit} at ${percent(f.line, 0)}`)
            .join(", ")
            .replace(/^p/, "P")}
        </Key>
        {marks.some((m) => m.limit === "pause") && (
          <Key mark={<Square cx={12} cy={12} />}>Paused</Key>
        )}
        {marks.some((m) => m.limit === "stop") && (
          <Key mark={<Stopped cx={12} cy={12} />}>Stopped for good</Key>
        )}
      </ul>
    </figure>
  )
}

function WhatFired({ size }: { size: DrillSize }) {
  return (
    <Table className="mt-6 table-fixed">
      <caption className="sr-only">
        When each loss limit fired with {betName(size.times)}
      </caption>
      <TableHeader>
        <TableRow className="border-foreground/40">
          <TableHead className="w-[52%] pl-0">Loss limit</TableHead>
          <TableHead className="px-0">When it fired</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {size.fired.map((f) => (
          <TableRow key={f.limit}>
            <TableHead
              scope="row"
              className="py-2 pr-3 pl-0 align-top leading-6 whitespace-normal"
            >
              <span className="font-bold">
                Down {percent(f.line, 1).replace(".0%", "%")}{" "}
                {LIMITS[f.limit].falls}
              </span>
              <span className="block font-normal text-muted-foreground">
                {LIMITS[f.limit].then}
              </span>
            </TableHead>
            <TableCell
              className={
                f.dates.length
                  ? "px-0 py-2 leading-6"
                  : "px-0 py-2 leading-6 text-muted-foreground"
              }
            >
              {firedLines(f).map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
