import { useRef, useState, type PointerEvent, type ReactNode } from "react"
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
import { Part, Section } from "@/components/section"
import { Await, Nothing } from "@/components/states"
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
import { CURRENCY_NAMES } from "@/lib/day"
import { count, money, percent, signedMoney, signedPercent } from "@/lib/format"
import { niceTicks } from "@/lib/results"
import type { Mood, Period, Trade, YourTrade } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"
import {
  drawLine,
  endings,
  follow,
  lesson,
  overPlan,
  openEndSentence,
  planSentence,
  reachOf,
  resultSentence,
  shapePath,
  SHAPES,
  sizeRules,
  smallest,
  whySentence,
  within,
  type Outcome,
  type Plan,
  type Shape,
  type Side,
  type SizeRule,
} from "@/lib/your-trade"

export function YourOwnTrade({ period }: { period: Period }) {
  const data = useData("your_trade", load.yourTrade)
  const trades = useData(`trades/${period}`, () => load.trades(period))
  return (
    <Section
      id="your-trade"
      title="Try to lose more than we planned"
      intro={
        <p>
          Pick a trade and draw what the price does next. The system's own rules
          choose the size and the way out. The prices here are made up by you,
          so your trade is not a result.
        </p>
      }
      notes={[
        ["Prices", "Made up"],
        ["Rules", "The published ones"],
      ]}
    >
      <Await from={data} what="the rules" height={1100}>
        {(rules) => <Workbench rules={rules} />}
      </Await>
      <Part title="How the real trades ended">
        <Await from={trades} what="the real trades" height={320}>
          {(list) => <RealEndings trades={list} />}
        </Await>
      </Part>
    </Section>
  )
}

const MOODS: [Mood, string][] = [
  ["calm", "Calm"],
  ["usual", "Usual"],
  ["rough", "Rough"],
]

function Workbench({ rules }: { rules: YourTrade }) {
  const [code, setCode] = useState(rules.currencies[0].code)
  const [side, setSide] = useState<Side>(1)
  const [mood, setMood] = useState<Mood>("usual")
  const [turns, setTurns] = useState(false)
  // A ready-made shape follows the other choices. A drawn path stays as it was drawn.
  const [prices, setPrices] = useState<Shape | number[]>("jump")

  const currency = rules.currencies.find((c) => c.code === code)!
  const move = currency.moves[mood]
  const path =
    typeof prices === "string"
      ? shapePath(prices, rules, currency, side, move)
      : prices.map((change) => within(reachOf(rules, currency, move), change))
  const turn = turns ? rules.days / 2 : null
  const plan: Plan = { currency, side, move, path, turn }
  const outcome = follow(rules, plan)
  const sizes = sizeRules(rules, currency, move)

  return (
    <div className="max-w-4xl">
      <Step n={1} title="Pick a trade">
        <div className="flex flex-wrap gap-x-8 gap-y-4">
          <Pick
            label="Currency"
            value={code}
            options={rules.currencies.map((c) => [
              c.code,
              c.code,
              CURRENCY_NAMES[c.code],
            ])}
            onPick={setCode}
          />
          <Pick
            label="Side"
            value={String(side)}
            options={[
              ["1", "Buy"],
              ["-1", "Sell"],
            ]}
            onPick={(v) => setSide(v === "1" ? 1 : -1)}
          />
          <Pick
            label="How much the price moves"
            value={mood}
            options={MOODS}
            onPick={(v) => setMood(v as Mood)}
          />
        </div>
        <p className="mt-3 text-base leading-6 text-muted-foreground">
          A normal daily move here is {percent(move, 2)}. That is a real figure
          for this currency, from our 22 years.
        </p>
      </Step>

      <Step n={2} title="Three rules pick a size. The smallest wins">
        <Sizes rules={rules} plan={plan} sizes={sizes} />
        <p className="mt-4 min-h-21 max-w-[42rem] sm:min-h-14">
          {planSentence(rules, plan, outcome)}
        </p>
      </Step>

      <Step n={3} title="Now draw the price">
        <Pick
          label="Start from"
          value={typeof prices === "string" ? prices : ""}
          options={SHAPES}
          onPick={(v) => setPrices(v as Shape)}
        />
        <div className="mt-4">
          <Pick
            label="The votes for this trade"
            value={turns ? "turn" : "stay"}
            options={[
              ["stay", "Keep agreeing"],
              ["turn", `Stop agreeing on day ${rules.days / 2}`],
            ]}
            onPick={(v) => setTurns(v === "turn")}
          />
        </div>
        <Drawing
          rules={rules}
          plan={plan}
          outcome={outcome}
          prices={prices}
          onDraw={setPrices}
        />
      </Step>

      <p className="mt-4 max-w-[42rem] text-base leading-6 text-muted-foreground">
        Charges on both orders are included ({money(outcome.costs)}). Interest
        is left out. So are the limits on the whole account, which can cut a new
        position further or refuse it. This follows one trade. After a stop, the
        system waits before it can get back in.
      </p>
    </div>
  )
}

/** The same rules on the published trades. */
function RealEndings({ trades }: { trades: Trade[] }) {
  if (trades.length === 0)
    return <Nothing title="No trades">None closed in this period.</Nothing>
  const over = overPlan(trades)
  return (
    <>
      <p className="max-w-[42rem]">
        <strong>
          {count(over.count)} of {count(trades.length)} trades lost more than we
          planned.
        </strong>{" "}
        {over.count > 0 &&
          `The worst lost ${over.worst.toFixed(1)} times the plan.`}
      </p>
      <Table className="mt-4 max-w-2xl">
        <TableHeader>
          <TableRow className="border-foreground/40">
            <TableHead className="pl-0">Why it closed</TableHead>
            <TableHead className="text-right">Trades</TableHead>
            <TableHead className="pr-0 text-right">
              Profit after costs
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {endings(trades).map((row) => (
            <TableRow key={row.name}>
              <TableHead
                scope="row"
                className="py-2 pl-0 align-middle whitespace-normal"
              >
                {row.name}
              </TableHead>
              <TableCell className="text-right font-mono">
                {count(row.trades)}
              </TableCell>
              <TableCell className="pr-0 text-right font-mono">
                {signedMoney(row.net)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="mt-4 max-w-[42rem]">{openEndSentence(trades)}</p>
      <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
        Trades closed at the stop had already gone wrong, so their loss does not
        show that the stop is a bad rule. Looked at after the result.
      </p>
    </>
  )
}

function Step({
  n,
  title,
  children,
}: {
  n: number
  title: string
  children: ReactNode
}) {
  return (
    <div className={n === 1 ? "" : "mt-10"}>
      <h3 className="mb-4 text-2xl leading-tight">
        {n}. {title}
      </h3>
      {children}
    </div>
  )
}

function Pick({
  label,
  value,
  options,
  onPick,
}: {
  label: string
  value: string
  options: [value: string, text: string, spoken?: string][]
  onPick: (value: string) => void
}) {
  return (
    <div>
      <p aria-hidden="true" className="mb-1 text-base leading-6 font-bold">
        {label}
      </p>
      <ToggleGroup
        variant="outline"
        aria-label={label}
        className="flex-wrap"
        value={[value]}
        onValueChange={([v]) => v && onPick(v)}
      >
        {options.map(([id, text, spoken]) => (
          <ToggleGroupItem
            key={id}
            value={id}
            aria-label={spoken}
            className="px-3"
          >
            {text}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}

function Sizes({
  rules,
  plan,
  sizes,
}: {
  rules: YourTrade
  plan: Plan
  sizes: SizeRule[]
}) {
  const chosen = smallest(sizes)
  const widest = Math.max(...sizes.map((s) => s.size))
  const words = {
    stop: `Lose about ${percent(rules.planned_loss)} at the stop`,
    jump: `Lose about ${percent(rules.stress_loss, 0)} in a sudden ${percent(plan.currency.jump, 0)} jump`,
    cap: `Never hold more than ${percent(rules.position_cap, 0)}`,
  }
  return (
    <ul className="space-y-3">
      {sizes.map((rule) => {
        const wins = rule.id === chosen.id
        return (
          <li
            key={rule.id}
            className="grid grid-cols-[1fr_auto] items-center gap-x-4 sm:grid-cols-[19rem_1fr_10rem]"
          >
            <span className={cn("leading-snug", wins && "font-bold")}>
              {words[rule.id]}
            </span>
            <span
              aria-hidden="true"
              className="h-4 max-sm:col-span-2 max-sm:row-start-2 max-sm:mt-1"
            >
              <span
                className={cn(
                  "block h-full border-2 border-foreground",
                  wins && "bg-foreground"
                )}
                style={{ width: `${(rule.size / widest) * 100}%` }}
              />
            </span>
            <span className={cn("font-mono", wins && "font-bold")}>
              {percent(rule.size)}
              {wins && <span className="font-sans"> decides</span>}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

const axis = {
  tickLine: false,
  axisLine: { stroke: "var(--noview)" },
  tickMargin: 8,
}

// Where the lines sit inside the chart, so a finger and the drawing agree.
const PLOT = { top: 12, right: 28, bottom: 34, left: 56 }

const Entry = ({ cx = 0, cy = 0, up }: Point & { up: boolean }) => (
  <path
    d={`M${cx} ${cy + (up ? -8 : 8)}l8 ${up ? 14 : -14}h-16Z`}
    fill="var(--foreground)"
    stroke="var(--background)"
    strokeWidth="2"
  />
)

function Drawing({
  rules,
  plan,
  outcome,
  prices,
  onDraw,
}: {
  rules: YourTrade
  plan: Plan
  outcome: Outcome
  prices: Shape | number[]
  onDraw: (prices: Shape | number[]) => void
}) {
  const [day, setDay] = useState(8)
  const last = useRef<{ day: number; change: number } | null>(null)
  const undo = useRef<Shape | number[]>([])
  const { path } = plan
  const reach = reachOf(rules, plan.currency, plan.move)
  // Room for the stop line too, wherever we get in.
  const edge = reach + plan.move * rules.stop_moves * (1 + reach)
  const ticks = niceTicks([-edge, edge], 5)
  const top = ticks[ticks.length - 1]
  const bottom = ticks[0]
  const change = (d: number) => (d === 0 ? 0 : path[d - 1])
  const rows = [0, ...path].map((value, d) => ({
    day: d,
    before: d <= 1 ? value : null,
    held: d >= 1 && d <= outcome.closed ? value : null,
    after: d >= outcome.closed ? value : null,
  }))

  const at = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const across = (event.clientX - box.left) / box.width
    const down = (event.clientY - box.top) / box.height
    const day = Math.round(across * path.length)
    return {
      day: Math.min(path.length, Math.max(1, day)),
      change: within(reach, top - down * (top - bottom)),
    }
  }
  const start = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    undo.current = prices
    event.currentTarget.setPointerCapture(event.pointerId)
    last.current = at(event)
    setDay(last.current.day)
    onDraw(drawLine(path, last.current, last.current))
  }
  const draw = (event: PointerEvent<HTMLDivElement>) => {
    if (!last.current) return
    const next = at(event)
    onDraw(drawLine(path, last.current, next))
    last.current = next
    setDay(next.day)
  }
  const stop = () => {
    last.current = null
  }
  // The browser cancels a touch that turns out to be a scroll. Put the price back.
  const cancel = () => {
    if (last.current) onDraw(undo.current)
    stop()
  }

  return (
    <figure className="my-6">
      <figcaption className="text-base leading-6 text-muted-foreground">
        Price change since the decision. Draw across the chart.
      </figcaption>
      <div className="relative mt-3">
        <ChartContainer
          config={{}}
          role="group"
          aria-label="Line chart of the price you made up. The sliders below change it, and the text below says what happened."
          className="aspect-auto h-72 w-full text-sm sm:h-88"
        >
          <LineChart
            data={rows}
            margin={{ top: PLOT.top, right: PLOT.right, bottom: 4, left: 0 }}
          >
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis
              dataKey="day"
              type="number"
              domain={[0, rules.days]}
              ticks={[0, 5, 10, 15, 20].filter((d) => d <= rules.days)}
              tickFormatter={(d: number) => (d === 0 ? "Decide" : `Day ${d}`)}
              height={30}
              {...axis}
            />
            <YAxis
              domain={[bottom, top]}
              ticks={ticks}
              width={PLOT.left}
              tickFormatter={(v: number) => signedPercent(v, 0)}
              {...axis}
              axisLine={false}
            />
            <ReferenceLine
              segment={[
                { x: 1, y: outcome.stop - 1 },
                { x: rules.days, y: outcome.stop - 1 },
              ]}
              stroke="var(--foreground)"
              strokeWidth={1.5}
              strokeDasharray="5 3"
            />
            <Line dataKey="before" stroke="var(--noview)" {...LINE} />
            <Line
              dataKey="after"
              stroke="var(--pen)"
              strokeDasharray="2 5"
              {...LINE}
            />
            <Line
              dataKey="held"
              stroke="var(--pen)"
              {...LINE}
              strokeWidth={3.5}
            />
            <ReferenceDot
              x={1}
              y={outcome.entry - 1}
              shape={(p: Point) => (
                <Entry cx={p.cx} cy={p.cy} up={plan.side > 0} />
              )}
            />
            <ReferenceDot
              x={outcome.closed}
              y={outcome.exit - 1}
              shape={(p: Point) => <Square cx={p.cx} cy={p.cy} />}
            />
          </LineChart>
        </ChartContainer>
        {/* A finger can still scroll the page up and down. */}
        <div
          data-testid="paper"
          className="absolute cursor-crosshair touch-pan-y select-none"
          style={PLOT}
          onPointerDown={start}
          onPointerMove={draw}
          onPointerUp={stop}
          onPointerCancel={cancel}
        />
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-base leading-6">
        <Key mark={<path d="M0 12H24" stroke="var(--pen)" strokeWidth="4" />}>
          Your price, while we hold
        </Key>
        <Key
          mark={
            <path
              d="M0 12H24"
              stroke="var(--foreground)"
              strokeWidth="2"
              strokeDasharray="5 3"
            />
          }
        >
          Stop line
        </Key>
        <Key mark={<Entry cx={12} cy={12} up={plan.side > 0} />}>We get in</Key>
        <Key mark={<Square cx={12} cy={12} />}>We get out</Key>
      </ul>
      <div role="status" className="mt-6 min-h-63 sm:min-h-42">
        <p className="font-heading text-3xl leading-tight font-extrabold sm:text-4xl">
          {resultSentence(outcome)}
        </p>
        <p className="mt-2 max-w-[42rem]">
          At the price we got, the planned loss was{" "}
          {money(outcome.planned_loss)}. {whySentence(outcome)}{" "}
          {lesson(rules, plan, outcome)}
        </p>
      </div>
      <p className="mt-4 text-base leading-6 text-muted-foreground">
        Or change one day at a time.
      </p>
      <div className="mt-2 grid gap-x-10 gap-y-2 sm:grid-cols-2">
        <div>
          <p className="font-bold">Day {day}</p>
          <Slider
            label="Day to change"
            valueText={`Day ${day}`}
            min={1}
            max={path.length}
            value={day}
            onValueChange={setDay}
          />
        </div>
        <div>
          <p className="font-bold">
            Price that day: {signedPercent(change(day))}
          </p>
          <Slider
            label={`Price change on day ${day}`}
            valueText={signedPercent(change(day))}
            min={-reach}
            max={reach}
            step={0.001}
            largeStep={0.01}
            value={change(day)}
            onValueChange={(value) => {
              const here = { day, change: value }
              onDraw(drawLine(path, here, here))
            }}
          />
        </div>
      </div>
    </figure>
  )
}

const LINE = {
  type: "linear",
  strokeWidth: 2,
  dot: false,
  activeDot: false,
  isAnimationActive: false,
} as const
