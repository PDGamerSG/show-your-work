import { useMemo, useState } from "react"
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"
import { PassMark } from "@/components/marks"
import { Receipt } from "@/components/receipt"
import { Part, Section } from "@/components/section"
import { Await } from "@/components/states"
import { ChartContainer } from "@/components/ui/chart"
import { Slider } from "@/components/ui/slider"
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
import { count, date, plural, signedPercent } from "@/lib/format"
import { changedBy, drawnPrices, firstCut } from "@/lib/peeking"
import { niceTicks, yearTicks } from "@/lib/results"
import type { Cheat, Cut, Peeking as PeekingData } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"

// The slider and the marks line up with the chart, so all three use these margins.
const AXIS = 48
const RIGHT = 14

export function Peeking() {
  const data = useData("peeking", load.peeking)
  return (
    <Section
      id="peek"
      title="Try to catch it peeking"
      intro={
        <p>
          A past test is worthless if a decision used a number from the future.
          So we cut the data at one date and make up every number after it. Then
          the system trades again. If an earlier decision changes, it peeked.
        </p>
      }
      notes={
        data.status === "ready"
          ? [
              ["Dates tested", count(data.data.cuts.length)],
              ["Promised in advance", "No"],
            ]
          : []
      }
    >
      <Await from={data} what="the peeking test" height={640}>
        {(peeking) => (
          <>
            <Test data={peeking} />
            <Earned data={peeking} />
            <Limits data={peeking} />
          </>
        )}
      </Await>
      <Receipt />
    </Section>
  )
}

const early = (cheat: Cheat) => `${plural(cheat.fixings, "day")} early`

function Test({ data }: { data: PeekingData }) {
  const [index, setIndex] = useState(() => firstCut(data.cuts))
  const [trader, setTrader] = useState(0)
  const cut = data.cuts[index]

  return (
    <div className="max-w-4xl">
      <p>
        <strong>1. Move the cut.</strong> The line is the price of one euro in
        dollars.
      </p>
      <Prices data={data} index={index} />
      <div data-tour-control style={{ paddingLeft: AXIS, paddingRight: RIGHT }}>
        <Slider
          label="Cut date"
          valueText={date(cut.date)}
          min={0}
          max={data.cuts.length - 1}
          value={index}
          onValueChange={setIndex}
        />
        <Marks cuts={data.cuts} trader={trader} index={index} />
      </div>

      <p className="mt-6" id="peek-trader">
        <strong>2. Choose who trades.</strong> We built two cheats, to see if
        the test can catch one.
      </p>
      <ToggleGroup
        variant="outline"
        aria-labelledby="peek-trader"
        value={[String(trader)]}
        onValueChange={(value) => value[0] && setTrader(Number(value[0]))}
        className="mt-2 flex-wrap"
      >
        <ToggleGroupItem value="0" className="px-4">
          Our system
        </ToggleGroupItem>
        {data.cheats.map((cheat, i) => (
          <ToggleGroupItem
            key={cheat.fixings}
            value={String(i + 1)}
            className="px-4"
          >
            Cheat: votes {early(cheat)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <Outcome data={data} cut={cut} trader={trader} />
    </div>
  )
}

const tick = { tickLine: false, tickMargin: 8 }

function Prices({ data, index }: { data: PeekingData; index: number }) {
  const cut = data.cuts[index]
  // One scale for every cut, so the true line stays still while the cut moves.
  const ticks = useMemo(
    () => niceTicks([...data.prices, ...data.cuts.flatMap((c) => c.path)], 6),
    [data]
  )
  return (
    <>
      <ChartContainer
        config={{}}
        role="img"
        aria-label={`Line chart of the euro's price. It is real up to ${date(cut.date)} and made up after that.`}
        className="mt-3 aspect-auto h-60 w-full text-sm sm:h-72"
      >
        <LineChart
          data={drawnPrices(data, index)}
          margin={{ top: 28, right: RIGHT, bottom: 4, left: 0 }}
          accessibilityLayer={false}
        >
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis
            dataKey="day"
            ticks={yearTicks(data.cuts.map((c) => c.date))}
            tickFormatter={(day: string) => day.slice(0, 4)}
            axisLine={{ stroke: "var(--noview)" }}
            {...tick}
          />
          <YAxis
            domain={[ticks[0], ticks[ticks.length - 1]]}
            ticks={ticks}
            width={AXIS}
            tickFormatter={(price: number) => `$${price.toFixed(1)}`}
            axisLine={false}
            {...tick}
          />
          <Line
            dataKey="made_up"
            stroke="var(--noview)"
            strokeWidth={2}
            strokeDasharray="3 4"
            dot={false}
            isAnimationActive={false}
          />
          <Line
            dataKey="real"
            stroke="var(--foreground)"
            strokeWidth={3}
            dot={false}
            isAnimationActive={false}
          />
          <ReferenceLine
            x={cut.date}
            stroke="var(--foreground)"
            strokeWidth={1.5}
            label={({ viewBox }: { viewBox: { x: number } }) => (
              <text
                x={viewBox.x}
                y={18}
                // Towards the middle, so the date never runs off the chart.
                textAnchor={index < data.cuts.length / 2 ? "start" : "end"}
                fill="var(--foreground)"
                fontSize={16}
                fontWeight={700}
              >
                Cut: {date(cut.date)}
              </text>
            )}
          />
        </LineChart>
      </ChartContainer>
      <ul className="mt-1 flex flex-wrap gap-x-6 text-base leading-6">
        {[
          ["Real", "var(--foreground)", 3, undefined],
          ["Made up", "var(--noview)", 2, "3 4"],
        ].map(([name, stroke, strokeWidth, strokeDasharray]) => (
          <li key={name} className="flex items-center gap-2">
            <svg viewBox="0 0 40 8" aria-hidden="true" className="h-2 w-10">
              <line
                x2="40"
                y1="4"
                y2="4"
                stroke={String(stroke)}
                strokeWidth={strokeWidth}
                strokeDasharray={strokeDasharray}
              />
            </svg>
            {name}
          </li>
        ))}
      </ul>
    </>
  )
}

/** One mark for each cut: tall if an earlier decision changed there, short if none did. */
function Marks({
  cuts,
  trader,
  index,
}: {
  cuts: Cut[]
  trader: number
  index: number
}) {
  return (
    <div aria-hidden="true" className="relative h-6">
      {cuts.map((cut, i) => {
        const changed = changedBy(cut, trader) > 0
        return (
          <span
            key={cut.date}
            className={cn(
              "absolute top-0 -translate-x-1/2",
              changed ? "h-6 bg-against" : "h-2 bg-noview",
              i === index ? "w-1" : "w-px sm:w-0.5"
            )}
            style={{ left: `${(i / (cuts.length - 1)) * 100}%` }}
          />
        )
      })}
    </div>
  )
}

function Outcome({
  data,
  cut,
  trader,
}: {
  data: PeekingData
  cut: Cut
  trader: number
}) {
  const changed = changedBy(cut, trader)
  const cheat = trader > 0 ? data.cheats[trader - 1] : null
  const tests = data.cuts.length
  const caughtAt = cheat
    ? cheat.caught
    : data.cuts.filter((c) => c.decisions_changed > 0).length
  return (
    <div className="mt-6 border-y border-foreground/30 py-5">
      <div aria-live="polite">
        <p>
          <span className="block font-heading text-3xl leading-tight font-bold sm:inline sm:text-4xl">
            {count(changed)} of {count(cut.decisions)}
          </span>{" "}
          earlier decisions changed
        </p>
        <p className="mt-2 flex max-w-[42rem] items-start gap-2">
          <PassMark
            passed={cheat ? (changed > 0 ? false : null) : changed === 0}
            className="mt-1"
          />
          <span>
            {cheat ? (
              changed > 0 ? (
                <>
                  <strong>Caught.</strong> It sees{" "}
                  {plural(cheat.fixings, "day")} ahead, so only the last{" "}
                  {cheat.fixings === 1 ? "day" : `${cheat.fixings} days`} before
                  the cut can give it away: {cheat.reach} decisions at most.
                </>
              ) : (
                <>
                  <strong>Not caught at this date.</strong> Votes often stay the
                  same from one day to the next, so this cheat can slip past one
                  cut. That is why we test {tests}.
                </>
              )
            ) : changed === 0 ? (
              <>
                <strong>No sign of peeking.</strong> We made up{" "}
                {count(cut.replaced)} later numbers: prices, interest rates,
                consumer prices and trader positions.
                {cut.later_changed > 0 &&
                  ` They do matter: ${count(cut.later_changed)} of ${count(cut.later)} later actions changed.`}
              </>
            ) : (
              <strong>It peeked.</strong>
            )}
          </span>
        </p>
      </div>
      <p className="mt-2 max-w-[42rem]">
        An earlier decision changed at <strong>{count(caughtAt)}</strong> of{" "}
        {tests} dates.{" "}
        {!cheat &&
          caughtAt === 0 &&
          "At these dates, no earlier decision used a value before its recorded publication date. "}
        The marks under the chart show each date: tall orange if a decision
        changed, short grey if none did.
      </p>
    </div>
  )
}

function Earned({ data }: { data: PeekingData }) {
  const tests = data.cuts.length
  const rows = [
    {
      name: "Our system",
      caught: data.cuts.filter((c) => c.decisions_changed > 0).length,
      ...data.honest,
    },
    ...data.cheats.map((cheat) => ({
      ...cheat,
      name: `Votes ${early(cheat)}`,
    })),
  ]
  return (
    <Part title="What peeking would have earned">
      <p className="max-w-[42rem]">
        Votes 1 day early means trading at the same price that made the
        decision. Votes 2 days early also means knowing the price after that. If
        a past test looks too good, look for this mistake first.
      </p>
      <Table className="mt-4 max-w-4xl">
        <TableHeader>
          <TableRow className="border-foreground/40">
            <TableHead className="pl-0">Who trades</TableHead>
            <TableHead className="px-1 text-right whitespace-normal sm:px-2">
              Caught at
            </TableHead>
            <TableHead className="text-right">Practice</TableHead>
            <TableHead className="pr-0 text-right whitespace-normal">
              Final test
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.name}>
              <TableHead
                scope="row"
                className="py-4 pl-0 align-top leading-snug whitespace-normal"
              >
                {row.name}
              </TableHead>
              <TableCell className="px-1 text-right font-mono whitespace-nowrap sm:px-2">
                {row.caught} of {tests}
              </TableCell>
              <TableCell className="text-right font-mono whitespace-nowrap">
                {signedPercent(row.development)}
              </TableCell>
              <TableCell className="pr-0 text-right font-mono whitespace-nowrap">
                {signedPercent(row.final)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Part>
  )
}

function Limits({ data }: { data: PeekingData }) {
  return (
    <Part title="What this test cannot show">
      <ul className="max-w-[42rem] list-disc space-y-2 pl-6">
        <li>
          It cannot prove that the person who chose the rules had never read
          about these years. It tests the code, not the person.
        </li>
        <li>
          It trusts the publication dates we recorded. If one of those is wrong,
          this test does not see it.
        </li>
        <li>
          It cannot see revised data. Our consumer prices come from one
          download, so they may include later corrections.
        </li>
        <li>
          A leak that rarely changes a vote could slip past every date we tried.
        </li>
      </ul>
      <p className="mt-4 max-w-[42rem] text-base leading-6 text-muted-foreground">
        {data.label} To run it yourself: <code>uv run afterwards peeking</code>
      </p>
    </Part>
  )
}
