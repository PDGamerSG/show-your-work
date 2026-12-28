import { memo, useMemo, useRef, type PointerEvent } from "react"
import { Slider } from "@/components/ui/slider"
import { longDate, money, percent, signedPercent } from "@/lib/format"
import { COMPARISONS, niceTicks, yearTicks } from "@/lib/results"
import type { Equity } from "@/lib/types"
import { fallOn, type Book } from "./board"
import { useNow, type Clock } from "./clock"

/** The charts are drawn in a box of 1000 by 100 and stretched, so no width is measured. */
const WIDE = 1000
const HIGH = 100
/** The room under the deepest limit line of the lower chart. */
const FLOOR = 1.12

const STROKES = {
  system: { colour: "var(--foreground)", dash: undefined, width: 2 },
  hold_all: { colour: "var(--series)", dash: undefined, width: 1.25 },
  carry_only: { colour: "var(--noview)", dash: "6 3", width: 1.25 },
  trend_only: { colour: "var(--noview)", dash: "1.5 3", width: 1.75 },
}

/** Each weekly value holds until the next one. A sloping line would lean towards a day that is
 * still hidden. */
export function holdUntilNext<T>(rows: number[], values: T[]): [number[], T[]] {
  const last = rows.length - 1
  return [
    rows.flatMap((row, i) => (i < last ? [row, rows[i + 1]] : [row])),
    values.flatMap((value, i) => (i < last ? [value, value] : [value])),
  ]
}

const pathOf = (
  rows: number[],
  values: (number | null)[],
  x: (row: number) => number,
  y: (value: number) => number
) =>
  values
    .map((value, i) =>
      value === null || rows[i] < 0
        ? ""
        : `${x(rows[i]).toFixed(1)} ${y(value).toFixed(2)}`
    )
    .filter(Boolean)
    .map((point, i) => (i ? "L" : "M") + point)
    .join("")

function useScales(book: Book, equity: Equity) {
  return useMemo(() => {
    const ticks = niceTicks([
      ...book.balance,
      ...COMPARISONS.slice(1).flatMap((c) => equity[c.id]),
    ])
    const [low, high] = [ticks[0], ticks[ticks.length - 1]]
    return {
      ticks,
      x: (row: number) => (row / book.last) * WIDE,
      y: (value: number) => HIGH - ((value - low) / (high - low)) * HIGH,
      down: (fall: number) => (fall / (book.limits.stop * FLOOR)) * HIGH,
    }
  }, [book, equity])
}

type Scales = ReturnType<typeof useScales>

/** The whole period, drawn once. A moving day only uncovers more of it. */
const BalanceLines = memo(function BalanceLines({
  book,
  equity,
  scales: { x, y },
}: {
  book: Book
  equity: Equity
  scales: Scales
}) {
  const row = new Map(book.dates.map((day, i) => [day, i]))
  const weeks = equity.dates.map((day) => row.get(day) ?? -1)
  const every = book.dates.map((_, i) => i)
  return (
    <svg
      viewBox={`0 0 ${WIDE} ${HIGH}`}
      preserveAspectRatio="none"
      className="size-full overflow-visible"
    >
      {[...COMPARISONS].reverse().map(({ id }) => (
        <path
          key={id}
          d={
            id === "system"
              ? pathOf(every, book.balance, x, y)
              : pathOf(...holdUntilNext(weeks, equity[id]), x, y)
          }
          fill="none"
          stroke={STROKES[id].colour}
          strokeWidth={STROKES[id].width}
          strokeDasharray={STROKES[id].dash}
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  )
})

const FallArea = memo(function FallArea({
  book,
  scales: { x, down },
}: {
  book: Book
  scales: Scales
}) {
  const every = book.dates.map((_, i) => i)
  const line = pathOf(
    every,
    every.map((i) => fallOn(book, i)),
    x,
    down
  )
  const half: [number, number][] = []
  book.steps.forEach((step, i) => {
    if (step !== "half") return
    if (half.length && half[half.length - 1][1] === i)
      half[half.length - 1][1] = i + 1
    else half.push([i, i + 1])
  })
  return (
    <svg
      viewBox={`0 0 ${WIDE} ${HIGH}`}
      preserveAspectRatio="none"
      className="size-full"
    >
      {half.map(([from, to]) => (
        <rect
          key={from}
          x={x(from)}
          width={x(to) - x(from)}
          height={HIGH}
          fill="var(--rule)"
          opacity="0.6"
        />
      ))}
      <path
        d={`${line}L${WIDE} 0L0 0Z`}
        fill="var(--against)"
        fillOpacity="0.22"
      />
      <path
        d={line}
        fill="none"
        stroke="var(--against)"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
})

const Grid = memo(function Grid({
  book,
  years,
}: {
  book: Book
  years: string[]
}) {
  return years.map((day) => (
    <span
      key={day}
      className="absolute inset-y-0 w-px bg-grid"
      style={{ left: `${(book.dates.indexOf(day) / book.last) * 100}%` }}
    />
  ))
})

/** Shows its children up to the chosen day. The rest of the line is not drawn at all. */
function Uncovered({
  at,
  children,
}: {
  at: number
  children: React.ReactNode
}) {
  return (
    <div
      data-testid="uncovered"
      className="absolute inset-0"
      style={{ clipPath: `inset(-4px ${100 - at}% -4px 0)` }}
    >
      {children}
    </div>
  )
}

function Dot({ at, top }: { at: number; top: number }) {
  return (
    <span
      className="absolute size-2.5 -translate-1/2 rounded-full border-2 border-background bg-pen"
      style={{ left: `${at}%`, top: `${top}%` }}
    />
  )
}

export function Chart({
  book,
  equity,
  clock,
}: {
  book: Book
  equity: Equity
  clock: Clock
}) {
  const { row } = useNow(clock)
  const scales = useScales(book, equity)
  const { limits, dates } = book
  const at = (row / book.last) * 100
  const fall = fallOn(book, row)
  const years = useMemo(() => yearTicks(dates, 6), [dates])

  // A finger that lands on the chart may only want to scroll the page. So a touch counts once
  // it moves sideways, or when it lifts again in the same place.
  const touch = useRef<{ x: number; y: number } | null>(null)

  function drag(event: PointerEvent<HTMLDivElement>) {
    if (event.type === "pointerdown") {
      if (event.button !== 0) return
      touch.current =
        event.pointerType === "touch"
          ? { x: event.clientX, y: event.clientY }
          : null
      if (touch.current) return
      event.currentTarget.setPointerCapture?.(event.pointerId)
    } else if (event.type === "pointercancel") {
      touch.current = null
      return
    } else if (event.type === "pointerup") {
      if (!touch.current) return
      touch.current = null
    } else if (event.buttons !== 1) return
    else if (touch.current) {
      const across = Math.abs(event.clientX - touch.current.x)
      const down = Math.abs(event.clientY - touch.current.y)
      if (across <= 6 || across <= down) return
      touch.current = null
      event.currentTarget.setPointerCapture?.(event.pointerId)
    }
    const box = event.currentTarget.getBoundingClientRect()
    if (box.width)
      clock.go(((event.clientX - box.left) / box.width) * book.last)
  }

  const pointer = {
    onPointerDown: drag,
    onPointerMove: drag,
    onPointerUp: drag,
    onPointerCancel: drag,
  }
  const plot = "relative cursor-ew-resize touch-pan-y select-none"
  return (
    <div>
      <Legend book={book} equity={equity} row={row} />
      <div className="mt-3 grid grid-cols-[3.25rem_minmax(0,1fr)] pr-3">
        <Scale
          marks={scales.ticks.map((tick) => [
            scales.y(tick),
            `$${(tick / 1000).toLocaleString("en-US")}k`,
          ])}
        />
        <div
          {...pointer}
          role="img"
          aria-label={`The balance up to ${longDate(dates[row])}: ${money(book.balance[row])}. Later days are hidden.`}
          className={`${plot} h-52 sm:h-60`}
        >
          <Grid book={book} years={years} />
          {scales.ticks.map((tick) => (
            <span
              key={tick}
              className="absolute inset-x-0 h-px bg-grid"
              style={{ top: `${scales.y(tick)}%` }}
            />
          ))}
          <Uncovered at={at}>
            <BalanceLines book={book} equity={equity} scales={scales} />
          </Uncovered>
          <span
            className="absolute inset-y-0 w-px bg-pen"
            style={{ left: `${at}%` }}
          />
          <Dot at={at} top={scales.y(book.balance[row])} />
        </div>

        <p className="col-start-2 mt-4 mb-1 text-sm leading-5 text-muted-foreground">
          Fall from the highest balance so far:{" "}
          <span className="font-medium text-foreground">{percent(fall)}</span>.
          Grey days traded at half size.
        </p>
        <Scale
          marks={[
            [0, "0%"],
            ...[limits.half, limits.pause, limits.stop].map(
              (line): [number, string] => [
                scales.down(line),
                `−${percent(line, 0)}`,
              ]
            ),
          ]}
        />
        <div
          {...pointer}
          role="img"
          aria-label={`The fall from the highest balance up to this day: ${percent(fall)}. The limits are ${percent(limits.half, 0)}, ${percent(limits.pause, 0)} and ${percent(limits.stop, 0)}.`}
          className={`${plot} h-28 border-t border-rule`}
        >
          <Grid book={book} years={years} />
          {(
            [
              [limits.half, "half size"],
              [limits.pause, "close all and pause"],
              [limits.stop, "stop for good"],
            ] as const
          ).map(([line, name]) => (
            <span
              key={name}
              className="absolute inset-x-0 border-t border-dashed border-pencil"
              style={{ top: `${scales.down(line)}%` }}
            >
              <span className="absolute top-px left-0 px-1 text-sm leading-4 text-muted-foreground">
                {name}
              </span>
            </span>
          ))}
          <Uncovered at={at}>
            <FallArea book={book} scales={scales} />
          </Uncovered>
          <span
            className="absolute inset-y-0 w-px bg-pen"
            style={{ left: `${at}%` }}
          />
          <Dot at={at} top={scales.down(fall)} />
        </div>
        <div className="col-start-2 -mb-1">
          <Slider
            label="Day"
            valueText={longDate(dates[row])}
            min={0}
            max={book.last}
            largeStep={21}
            value={row}
            onValueChange={(value) => clock.go(value)}
          />
        </div>
        <div
          aria-hidden="true"
          className="relative col-start-2 h-5 text-sm leading-5 text-muted-foreground"
        >
          {years.map((day) => (
            <span
              key={day}
              className="absolute -translate-x-1/2"
              style={{ left: `${(dates.indexOf(day) / book.last) * 100}%` }}
            >
              {day.slice(0, 4)}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

const Scale = memo(function Scale({ marks }: { marks: [number, string][] }) {
  return (
    <div
      aria-hidden="true"
      className="relative pr-2 text-right text-sm leading-4 text-muted-foreground"
    >
      {marks.map(([top, text]) => (
        <span
          key={text}
          className="absolute right-2 -translate-y-1/2"
          style={{ top: `${top}%` }}
        >
          {text}
        </span>
      ))}
    </div>
  )
})

/** The key of the chart, with each line's change so far. */
function Legend({
  book,
  equity,
  row,
}: {
  book: Book
  equity: Equity
  row: number
}) {
  const day = book.dates[row]
  let week = 0
  while (week + 1 < equity.dates.length && equity.dates[week + 1] <= day) week++
  return (
    <ul className="grid gap-x-6 gap-y-1 text-sm leading-5 sm:flex sm:flex-wrap">
      {COMPARISONS.map(({ id, name }) => {
        const values = equity[id]
        const [first, now] = [values[0], values[week]]
        const change =
          id === "system"
            ? book.balance[row] / book.balance[0] - 1
            : first && now !== null
              ? now / first - 1
              : null
        const { colour, dash, width } = STROKES[id]
        return (
          <li key={id} className="flex items-center gap-2">
            <svg viewBox="0 0 20 4" aria-hidden="true" className="h-1 w-5">
              <path
                d="M0 2H20"
                stroke={colour}
                strokeWidth={width + 0.5}
                strokeDasharray={dash}
              />
            </svg>
            <span className="text-muted-foreground max-sm:w-28">{name}</span>
            <span className="min-w-13 font-medium">
              {signedPercent(change)}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
