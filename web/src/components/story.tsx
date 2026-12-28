import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"
import { actionColour, VoteShape } from "@/components/marks"
import { Section } from "@/components/section"
import { Await, Nothing } from "@/components/states"
import { Button } from "@/components/ui/button"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import { load } from "@/lib/data"
import { CURRENCY_NAMES, FACTORS } from "@/lib/day"
import { cents, date } from "@/lib/format"
import { niceTicks } from "@/lib/results"
import type { Num, Period, Story } from "@/lib/types"
import { useData } from "@/lib/use-data"

export function OneTrade({
  period,
  followed,
  onFollow,
}: {
  period: Period
  /** The story to show. An id from another period falls back to the first story. */
  followed: string | null
  onFollow: (storyId: string) => void
}) {
  const data = useData(`stories/${period}`, () => load.stories(period))
  const stories = data.status === "ready" ? data.data : []
  const story = stories.find((s) => s.id === followed) ?? stories[0]
  return (
    <Section
      id="trade"
      title="One trade, start to finish"
      intro={
        <p>
          Follow one trade from the first vote to the last cent. Fixed rules
          pick which trades are shown here. We do not.
        </p>
      }
      notes={
        story
          ? [
              ["Decided", date(story.decided)],
              ["Closed", date(story.closed)],
              ["Result", cents(story.net_pnl)],
            ]
          : []
      }
    >
      <Await from={data} what="the trades" height={[2604, 1897]}>
        {() =>
          story ? (
            <>
              <Choices stories={stories} shown={story} onFollow={onFollow} />
              <Told story={story} />
            </>
          ) : (
            <Nothing title="No trade to follow">
              The system closed no trades in this period.
            </Nothing>
          )
        }
      </Await>
    </Section>
  )
}

function Choices({
  stories,
  shown,
  onFollow,
}: {
  stories: Story[]
  shown: Story
  onFollow: (storyId: string) => void
}) {
  return (
    <ul aria-label="Trades to follow" className="flex flex-wrap gap-2">
      {stories.map((s) => (
        <li key={s.id}>
          <Button
            variant="outline"
            aria-pressed={s === shown}
            className="h-auto max-w-full text-left whitespace-normal aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            onClick={() => onFollow(s.id)}
          >
            {s.picked}
          </Button>
        </li>
      ))}
    </ul>
  )
}

function Told({ story }: { story: Story }) {
  return (
    <article aria-label={story.title} className="mt-8">
      <h3 className="max-w-3xl text-3xl leading-[1.15] font-extrabold sm:text-4xl">
        {story.title}
      </h3>
      <p className="mt-3 max-w-[42rem] text-muted-foreground">
        {story.why_picked}
      </p>
      <Price story={story} />
      <ol className="mt-10 max-w-3xl border-t border-border">
        {story.steps.map((step, i) => (
          <li
            key={step.title}
            className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 border-b border-border py-5 sm:grid-cols-[2.5rem_minmax(0,1fr)]"
          >
            <span
              aria-hidden="true"
              className="font-heading text-2xl leading-tight font-bold text-noview"
            >
              {i + 1}
            </span>
            <div>
              <h4 className="text-xl leading-tight">{step.title}</h4>
              <p className="mt-1.5 max-w-[42rem]">{step.text}</p>
              {i === WHY && <Voters story={story} />}
              {i === BILL && <Bill story={story} />}
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-8 text-base font-bold">What this trade teaches</p>
      <p className="mt-1 max-w-[40rem] font-heading text-2xl leading-snug font-bold">
        {story.lesson}
      </p>
    </article>
  )
}

// Two of the seven steps show more than a paragraph.
const WHY = 0
const BILL = 5

/** The factors that took a side, with what they had read. */
function Voters({ story }: { story: Story }) {
  return (
    <ul className="mt-3 space-y-1.5">
      {FACTORS.map((factor, i) => {
        const vote = story.votes[i] ?? 0
        return vote === 0 ? null : (
          <li key={factor.id} className="flex items-start gap-2 leading-snug">
            <VoteShape value={vote} className={`mt-1 ${actionColour(vote)}`} />
            <span>
              <strong>{factor.name}</strong>: {story.readings[i]}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function Bill({ story }: { story: Story }) {
  return (
    <table className="mt-3 w-full max-w-[34rem]">
      <caption className="sr-only">What made up the result</caption>
      <tbody>
        {story.bill.map((line) => (
          <tr key={line.name} className="border-b border-border">
            <th
              scope="row"
              className="py-1.5 pr-4 text-left leading-snug font-normal"
            >
              {line.name}
            </th>
            <td className="py-1.5 text-right align-top font-mono whitespace-nowrap">
              {cents(line.amount)}
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="border-b-4 border-double border-foreground">
          <th scope="row" className="py-1.5 pr-4 text-left">
            {story.net_pnl < 0
              ? "We lost"
              : story.net_pnl > 0
                ? "We made"
                : "Result"}
          </th>
          <td className="py-1.5 text-right font-mono font-bold whitespace-nowrap">
            {cents(story.net_pnl)}
          </td>
        </tr>
      </tfoot>
    </table>
  )
}

const axis = {
  tickLine: false,
  axisLine: { stroke: "var(--noview)" },
  tickMargin: 8,
}

const price = (value: Num) =>
  value === null ? "no price" : `$${value.toFixed(4)}`

/** A triangle where we got in, a square where we got out. */
function EntryShape({ cx = 8, cy = 8, up }: Point & { up: boolean }) {
  const tip = up ? -8 : 8
  return (
    <path
      d={`M${cx} ${cy + tip} L${cx + 8} ${cy - tip * 0.75} H${cx - 8} Z`}
      fill="var(--foreground)"
      stroke="var(--background)"
      strokeWidth="2"
    />
  )
}

function ExitShape({ cx = 8, cy = 8 }: Point) {
  return (
    <rect
      x={cx - 6.5}
      y={cy - 6.5}
      width="13"
      height="13"
      fill="var(--foreground)"
      stroke="var(--background)"
      strokeWidth="2"
    />
  )
}

interface Point {
  cx?: number
  cy?: number
}

function Price({ story }: { story: Story }) {
  const buying = story.side === "BUY"
  const name = CURRENCY_NAMES[story.currency] ?? story.currency
  // Pencil before we got in, ink while we held it. Both lines touch at the entry.
  const rows = story.dates.map((day, i) => ({
    day,
    price: story.prices[i],
    before: day <= story.opened ? story.prices[i] : null,
    held: day >= story.opened ? story.prices[i] : null,
  }))
  const ticks = niceTicks([...story.prices, story.stop], 5)
  const steps = [
    {
      mark: <EntryShape up={buying} />,
      text: `${buying ? "Bought" : "Sold"} at ${price(story.entry)}, ${date(story.opened)}`,
    },
    {
      mark: (
        <line
          x1="0"
          x2="16"
          y1="8"
          y2="8"
          stroke="var(--foreground)"
          {...DASHES}
        />
      ),
      text: `Stop line at ${price(story.stop)}`,
    },
    {
      mark: <ExitShape />,
      text: `${buying ? "Sold" : "Bought back"} at ${price(story.exit)}, ${date(story.closed)}`,
    },
  ]
  return (
    <figure className="mt-6">
      <figcaption className="text-base leading-6 text-muted-foreground">
        Dollars for {story.per === 1 ? "one" : story.per} {name}, one price a
        day
      </figcaption>
      <ChartContainer
        config={{}}
        role="group"
        aria-label={`Line chart of the ${name}. ${steps.map((s) => s.text).join(". ")}.`}
        className="mt-3 aspect-auto h-64 w-full text-sm sm:h-80"
      >
        <LineChart
          data={rows}
          margin={{ top: 12, right: 32, bottom: 4, left: 0 }}
        >
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis
            dataKey="day"
            tickFormatter={date}
            interval="preserveStartEnd"
            minTickGap={28}
            {...axis}
          />
          <YAxis
            domain={[ticks[0], ticks[ticks.length - 1]]}
            ticks={ticks}
            width={64}
            tickFormatter={(v: number) => `$${v.toFixed(3)}`}
            {...axis}
            axisLine={false}
          />
          <ChartTooltip
            isAnimationActive={false}
            cursor={{ stroke: "var(--foreground)", strokeWidth: 1 }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <div className="rounded-lg border border-input bg-popover px-3 py-2 text-base leading-6 text-foreground shadow-xl shadow-black/40">
                  <p className="font-bold">{date(String(label))}</p>
                  <p className="font-mono">
                    {price((payload[0].payload as { price: Num }).price)}
                  </p>
                </div>
              ) : null
            }
          />
          <ReferenceLine
            y={story.stop}
            stroke="var(--foreground)"
            {...DASHES}
          />
          <Line
            dataKey="before"
            stroke="var(--noview)"
            strokeWidth={1.5}
            {...LINE}
          />
          <Line
            dataKey="held"
            stroke="var(--foreground)"
            strokeWidth={3}
            {...LINE}
          />
          <ReferenceDot
            x={story.opened}
            y={story.entry}
            shape={(p: Point) => <EntryShape cx={p.cx} cy={p.cy} up={buying} />}
          />
          <ReferenceDot
            x={story.closed}
            y={story.exit}
            shape={(p: Point) => <ExitShape cx={p.cx} cy={p.cy} />}
          />
        </LineChart>
      </ChartContainer>
      <ul className="mt-3 flex flex-col gap-x-8 gap-y-1 text-base leading-6 md:flex-row md:flex-wrap">
        {steps.map((s) => (
          <li key={s.text} className="flex items-center gap-2">
            <svg
              viewBox="0 0 16 16"
              aria-hidden="true"
              className="size-4 shrink-0"
            >
              {s.mark}
            </svg>
            {s.text}
          </li>
        ))}
      </ul>
    </figure>
  )
}

const DASHES = { strokeWidth: 1.5, strokeDasharray: "5 3" }
const LINE = {
  type: "linear",
  dot: false,
  activeDot: false,
  connectNulls: true,
  isAnimationActive: false,
} as const
