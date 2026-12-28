import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"
import { type Point, Square } from "@/components/marks"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import { date, monthNames } from "@/lib/format"
import { niceTicks } from "@/lib/results"
import type { Book, Trade } from "./data"
import { timeOf } from "./totals"
import { quote } from "./words"
import { noUprightLines } from "../grid"

interface Day {
  time: number
  day: string
  price: number
  /** The price while the trade was open. */
  held: number | null
}

/** The days of the trade, with some before and after so that a short one can be seen. */
export function daysAround(trade: Trade, book: Book): Day[] {
  const pad = Math.max(10, Math.round((trade.closedAt - trade.openedAt) / 6))
  const first = Math.max(0, trade.openedAt - pad)
  const last = Math.min(book.dates.length - 1, trade.closedAt + pad)
  const prices = book.prices[trade.currency]
  return book.dates.slice(first, last + 1).map((day, i) => {
    const at = first + i
    const open = at >= trade.openedAt && at <= trade.closedAt
    return {
      time: timeOf(day),
      day,
      price: prices[at],
      held: open ? prices[at] : null,
    }
  })
}

const shortDay = (time: number) => {
  const day = new Date(time)
  return `${day.getUTCDate()} ${monthNames[day.getUTCMonth()]}`
}

/** Up for a buy and down for a sell, with its point on the price. */
function Opening({ cx = 0, cy = 0, side }: Point & { side: 1 | -1 }) {
  return (
    <path
      d={`M${cx} ${cy}l7 ${side * 13}h-14Z`}
      fill={side > 0 ? "var(--for)" : "var(--against)"}
      stroke="var(--background)"
      strokeWidth="1.5"
    />
  )
}

export function PriceChart({ trade, book }: { trade: Trade; book: Book }) {
  const days = daysAround(trade, book)
  const ticks = niceTicks([...days.map((d) => d.price), trade.stop], 5)
  const step = ticks[1] - ticks[0]
  const digits = Math.max(0, Math.ceil(-Math.log10(step) - 1e-9))
  const start = days[0].time
  const span = days[days.length - 1].time - start
  const opened = timeOf(trade.opened)
  const closed = timeOf(trade.closed)
  return (
    <figure>
      <ChartContainer
        config={{}}
        role="group"
        aria-label={`Line chart of the daily price. Opened at ${quote(trade.entry)} on ${date(trade.opened)}, closed at ${quote(trade.exit)} on ${date(trade.closed)}. The stop stood at ${quote(trade.stop)}.`}
        className="aspect-auto h-52 w-full text-sm"
      >
        <LineChart
          accessibilityLayer={false}
          data={days}
          margin={{ top: 14, right: 14, bottom: 0, left: 0 }}
        >
          <CartesianGrid {...noUprightLines} stroke="var(--grid)" />
          <XAxis
            interval={0}
            dataKey="time"
            type="number"
            domain={[start, start + span]}
            ticks={[0.1, 0.5, 0.9].map((part) => start + part * span)}
            tickFormatter={shortDay}
            height={26}
            tickLine={false}
            axisLine={false}
            tickMargin={6}
          />
          <YAxis
            interval={0}
            domain={[ticks[0], ticks[ticks.length - 1]]}
            ticks={ticks}
            tickFormatter={(v: number) => v.toFixed(digits)}
            width={56}
            tickLine={false}
            axisLine={false}
            tickMargin={6}
          />
          <ChartTooltip
            isAnimationActive={false}
            content={({ active, payload }) => {
              const day = payload?.[0]?.payload as Day | undefined
              if (!active || !day) return null
              return (
                <div className="rounded-lg border border-input bg-raised px-2.5 py-1.5 text-sm leading-5 text-foreground">
                  <p>{date(day.day)}</p>
                  <p>{quote(day.price)}</p>
                  <p className="text-muted-foreground">
                    {day.held !== null
                      ? "Trade open"
                      : day.time < opened
                        ? "Before the trade"
                        : "After the trade"}
                  </p>
                </div>
              )
            }}
          />
          <ReferenceLine
            segment={[
              { x: opened, y: trade.stop },
              { x: closed, y: trade.stop },
            ]}
            stroke="var(--against)"
            strokeWidth={2}
            strokeDasharray="5 4"
          />
          {(["price", "held"] as const).map((key) => (
            <Line
              key={key}
              dataKey={key}
              type="linear"
              dot={false}
              activeDot={false}
              isAnimationActive={false}
              stroke={key === "held" ? "var(--foreground)" : "var(--pencil)"}
              strokeWidth={key === "held" ? 2 : 1.5}
            />
          ))}
          <ReferenceDot
            x={opened}
            y={trade.entry}
            shape={(p: Point) => <Opening {...p} side={trade.side} />}
          />
          <ReferenceDot x={closed} y={trade.exit} shape={Square} />
        </LineChart>
      </ChartContainer>
      <figcaption className="mt-1 text-sm leading-5 text-muted-foreground">
        US dollars for one unit. Triangle: opened. Square: closed. Red dashes:
        the stop. The grey line shows the days before and what happened next.
      </figcaption>
    </figure>
  )
}
