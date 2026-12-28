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
import { Diamond, Key, Square, type Point } from "@/components/marks"
import { Part, Section } from "@/components/section"
import { Await, Nothing } from "@/components/states"
import { Button } from "@/components/ui/button"
import { ChartContainer } from "@/components/ui/chart"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { load } from "@/lib/data"
import { count, date, month, percent } from "@/lib/format"
import { lastValue, niceTicks, yearTicks } from "@/lib/results"
import type { Equity, Period, Start, Waiting as Facts } from "@/lib/types"
import { useData } from "@/lib/use-data"
import {
  longestSentence,
  startSentences,
  waitingTitle,
  waitText,
  yearly,
} from "@/lib/waiting"

export function Waiting({ period }: { period: Period }) {
  const data = useData(`waiting/${period}`, () => load.waiting(period))
  const equity = useData(`equity/${period}`, () => load.equity(period))
  const facts = data.status === "ready" ? data.data : null
  return (
    <Section
      id="waiting"
      lines={[2, 2]}
      title={facts ? waitingTitle(facts) : "How long would you have waited?"}
      intro={
        <p>
          Suppose you had put money into this account on one day. When would you
          have been ahead for good? That means above your start, and never back
          to it before the test ended. Every result here is above cash, so
          "ahead" means ahead of money left in cash.
        </p>
      }
      notes={
        facts
          ? [
              ["Start days", count(facts.start_days)],
              ["Never ahead for good", count(facts.never)],
              ["Looked at after the result", "Yes"],
            ]
          : []
      }
    >
      <Await from={data} what="the waits" height={[1020, 880]}>
        {(w) =>
          w.starts.length === 0 ? (
            <Nothing title="No days to start on">
              There is no balance for this period.
            </Nothing>
          ) : (
            <>
              <Await from={equity} what="the balance" height={560}>
                {/* A new period starts again at its first month. */}
                {(e) => <PickAStart key={period} w={w} equity={e} />}
              </Await>
              <EveryYear w={w} />
              <UnderAHigh w={w} />
            </>
          )
        }
      </Await>
    </Section>
  )
}

function PickAStart({ w, equity }: { w: Facts; equity: Equity }) {
  const [at, setAt] = useState(0)
  const start = w.starts[at]
  const name = (i: number) => month(w.starts[i].date.slice(0, 7))
  const [wait, fall] = startSentences(w, start)
  return (
    <div className="max-w-4xl">
      <div role="status" className="min-h-28 max-w-[42rem] sm:min-h-21">
        <p>
          <strong>{wait}</strong> {fall}
        </p>
      </div>
      <Chart w={w} equity={equity} start={start} />
      <label htmlFor="start-month" className="mt-4 block font-bold">
        Pick a start month: {name(at)}
      </label>
      {/* Lines up with the chart above it: the axis is 64 wide, and the thumb 16. */}
      <div className="pl-14">
        <input
          id="start-month"
          type="range"
          min={0}
          max={w.starts.length - 1}
          value={at}
          aria-valuetext={name(at)}
          onChange={(event) => setAt(Number(event.target.value))}
          className="block h-11 w-full cursor-pointer accent-pen"
        />
      </div>
      <div className="mt-1 flex flex-wrap gap-3">
        <Button
          variant="outline"
          disabled={at === 0}
          onClick={() => setAt(at - 1)}
        >
          One month earlier
        </Button>
        <Button
          variant="outline"
          disabled={at === w.starts.length - 1}
          onClick={() => setAt(at + 1)}
        >
          One month later
        </Button>
      </div>
      <p className="mt-3 text-base leading-6 text-muted-foreground">
        Each start is the first trading day of its month. You join the account
        as it stood that day, with the trades it already held.
      </p>
      {w.middle_days === null && (
        <p className="mt-3 max-w-[42rem]">
          The test ended {percent(Math.abs(lastValue(equity.drawdown) ?? 0))}{" "}
          below its highest balance. That is why so many starts were not ahead
          on the last day. Some of them had been ahead for a while before.
        </p>
      )}
    </div>
  )
}

const axis = {
  tickLine: false,
  axisLine: { stroke: "var(--noview)" },
  tickMargin: 8,
}

/** Not reached: an open end, so it differs from the square without the colour. */
const OpenEnd = ({ cx = 0, cy = 0 }: Point) => (
  <path
    d={`M${cx - 6} ${cy - 6}L${cx + 6} ${cy + 6}M${cx + 6} ${cy - 6}L${cx - 6} ${cy + 6}`}
    stroke="var(--foreground)"
    strokeWidth="3"
  />
)

const Lowest = ({ cx = 0, cy = 0 }: Point) => (
  <circle
    cx={cx}
    cy={cy}
    r="6"
    fill="var(--background)"
    stroke="var(--foreground)"
    strokeWidth="2.5"
  />
)

const time = (day: string) => Date.parse(day)

function Chart({
  w,
  equity,
  start,
}: {
  w: Facts
  equity: Equity
  start: Start
}) {
  const rows = equity.dates.map((day, i) => ({
    day: time(day),
    balance: equity.system[i],
  }))
  const ticks = niceTicks(equity.system)
  const until = start.ahead ?? w.end
  const from = { x: time(start.date), y: start.balance }
  const to = { x: time(until), y: start.balance }
  const lowest = {
    x: time(start.deepest_date),
    y: start.balance * (1 + start.deepest),
  }
  const End = start.ahead ? Square : OpenEnd
  return (
    <figure className="mt-4">
      <ChartContainer
        config={{}}
        role="group"
        aria-label={`Line chart of the balance, with your wait drawn on it from ${date(start.date)} to ${date(until)}. The sentences above say the same.`}
        className="aspect-auto h-72 w-full text-sm sm:h-88"
      >
        <LineChart
          data={rows}
          margin={{ top: 12, right: 8, bottom: 4, left: 0 }}
        >
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis
            dataKey="day"
            type="number"
            domain={["dataMin", "dataMax"]}
            ticks={yearTicks(equity.dates).map(time)}
            tickFormatter={(ms: number) =>
              String(new Date(ms).getUTCFullYear())
            }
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
          <Line
            dataKey="balance"
            type="linear"
            stroke="var(--foreground)"
            strokeWidth={2}
            dot={false}
            activeDot={false}
            isAnimationActive={false}
          />
          <ReferenceLine
            segment={[from, to]}
            stroke="var(--pen)"
            strokeWidth={4}
          />
          {start.deepest < 0 && <ReferenceDot {...lowest} shape={Lowest} />}
          <ReferenceDot {...to} shape={End} />
          <ReferenceDot {...from} shape={Diamond} />
        </LineChart>
      </ChartContainer>
      <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-base leading-6">
        <Key mark={<Diamond cx={12} cy={12} />}>Your start</Key>
        <Key mark={<path d="M0 12H24" stroke="var(--pen)" strokeWidth="4" />}>
          Your wait
        </Key>
        {start.deepest < 0 && (
          <Key mark={<Lowest cx={12} cy={12} />}>Deepest fall</Key>
        )}
        <Key mark={<End cx={12} cy={12} />}>
          {start.ahead ? "Ahead for good" : "The test ended first"}
        </Key>
      </ul>
    </figure>
  )
}

/** The same waits for people who cannot use the chart, or would sooner read. */
function EveryYear({ w }: { w: Facts }) {
  return (
    <details className="mt-3 max-w-3xl">
      <summary className="flex min-h-11 w-fit cursor-pointer items-center font-bold underline underline-offset-4">
        Read one start for each year
      </summary>
      <Table className="mt-2">
        <TableHeader>
          <TableRow className="border-foreground/40">
            <TableHead className="pl-0">Started</TableHead>
            <TableHead className="text-right whitespace-normal">
              Ahead for good after
            </TableHead>
            <TableHead className="pr-0 text-right whitespace-normal">
              Deepest fall on the way
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {yearly(w.starts).map((start) => (
            <TableRow key={start.date}>
              <TableHead
                scope="row"
                className="py-2 pl-0 align-middle whitespace-nowrap"
              >
                {date(start.date)}
              </TableHead>
              <TableCell className="py-2 text-right">
                {start.days === null ? "Never" : waitText(start.days)}
              </TableCell>
              <TableCell className="py-2 pr-0 text-right font-mono">
                {percent(Math.abs(start.deepest))}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </details>
  )
}

function UnderAHigh({ w }: { w: Facts }) {
  return (
    <Part title="How long below an earlier high?">
      <p className="max-w-[42rem]">
        On {percent(w.days_below_high, 0)} of days, the balance was below a high
        it had already reached. {longestSentence(w)}
      </p>
      <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
        These waits are known only because the test is over. They do not say how
        long the next one will be. {w.label}
      </p>
    </Part>
  )
}
