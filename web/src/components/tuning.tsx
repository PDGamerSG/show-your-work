import { useEffect, useRef, useState, type ReactNode } from "react"
import {
  CartesianGrid,
  ReferenceDot,
  ReferenceLine,
  Scatter,
  ScatterChart,
  XAxis,
  YAxis,
} from "recharts"
import { Part, Section } from "@/components/section"
import { Await } from "@/components/states"
import { Button } from "@/components/ui/button"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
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
import { count, percent, plural, signedPercent } from "@/lib/format"
import { niceTicks } from "@/lib/results"
import {
  best,
  carriedOver,
  groups,
  KNOB_TEXT,
  knobLabel,
  lost,
  madeOrLost,
  nextTo,
  ordinal,
  place,
  positions,
  turn,
} from "@/lib/tuning"
import type { Tuning as Facts, TuningPeriod } from "@/lib/types"
import { useData } from "@/lib/use-data"

export function Tuning() {
  const data = useData("tuning", load.tuning)
  const facts = data.status === "ready" ? data.data : null
  return (
    <Section
      id="tuning"
      title="How to make the past look good"
      intro={
        <p>
          Why didn't we change the settings until it made money? Because that is
          easy, and it tells you very little. Try it. Turn the knobs until the
          practice years look good, then see what the same settings did next.
        </p>
      }
      notes={
        facts
          ? [
              ["Knobs", count(facts.knobs.length)],
              ["Mixes", count(facts.outcome.mixes)],
              ["Looked at after the result", "Yes"],
            ]
          : []
      }
    >
      <Await from={data} what="the settings" height={640}>
        {(t) => (
          <>
            <Game t={t} />
            <Ours t={t} />
          </>
        )}
      </Await>
    </Section>
  )
}

const span = ({ years }: TuningPeriod) => `${years[0]} to ${years[1]}`

function Game({ t }: { t: Facts }) {
  const [mix, setMix] = useState(t.ours)
  const [tried, setTried] = useState<ReadonlySet<number>>(new Set())
  const [searched, setSearched] = useState(false)
  // The mix that was chosen before the visitor saw the final test.
  const [openedWith, setOpenedWith] = useState<number | null>(null)

  const { returns, trades, falls } = t.development
  const mixes = returns.length
  const top = best(returns)
  const bestSoFar = searched
    ? returns[top]
    : tried.size > 0
      ? Math.max(...[...tried].map((i) => returns[i]))
      : null
  const at = positions(t.knobs, mix)

  function pick(next: number) {
    setMix(next)
    setTried((before) => new Set(before).add(next))
  }

  return (
    <>
      <div>
        {/* Stays in view on a phone, where the knobs are taller than the screen. */}
        <dl className="grid max-w-4xl grid-cols-3 gap-x-4 border-y border-foreground/30 bg-background py-3 max-sm:sticky max-sm:top-0 max-sm:z-10 sm:gap-x-8 sm:py-5">
          <Figure name="Practice" value={signedPercent(returns[mix])} />
          <Figure
            name="Best so far"
            value={bestSoFar === null ? "none yet" : signedPercent(bestSoFar)}
          />
          <Figure
            name="Mixes tried"
            value={count(searched ? mixes : tried.size)}
            note={`of ${count(mixes)}`}
          />
        </dl>
        <p role="status" className="mt-3 max-w-[42rem]">
          {mix === t.ours ? "With our own settings, it " : "With this mix, it "}
          {madeOrLost(returns[mix])} in practice, {span(t.development)}. It made{" "}
          {plural(trades[mix], "trade")}, and its largest fall was{" "}
          {percent(Math.abs(falls[mix]))}.
          {searched && ` The computer has now tried all ${count(mixes)} mixes.`}
        </p>

        <div className="mt-6 grid max-w-4xl gap-x-10 gap-y-5 md:grid-cols-2">
          {t.knobs.map(({ setting, values }, knob) => (
            <div key={setting}>
              <p id={`knob-${knob}`} className="leading-snug">
                <strong>{KNOB_TEXT[setting].name}.</strong>{" "}
                {KNOB_TEXT[setting].question}
              </p>
              <ToggleGroup
                variant="outline"
                aria-labelledby={`knob-${knob}`}
                value={[String(at[knob])]}
                onValueChange={(value) =>
                  value[0] && pick(turn(t.knobs, mix, knob, Number(value[0])))
                }
                className="mt-2 grid w-full grid-cols-3"
              >
                {values.map((value, i) => (
                  <ToggleGroupItem key={i} value={String(i)} className="px-1">
                    {knobLabel(setting, value)}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          ))}
        </div>
        <p className="mt-3 text-base leading-6 text-muted-foreground">
          The middle choice is always ours.
        </p>
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        <Button
          variant="outline"
          onClick={() => {
            pick(top)
            setSearched(true)
          }}
        >
          Find the best one for me
        </Button>
        <Button variant="outline" onClick={() => pick(t.ours)}>
          Back to our settings
        </Button>
        {openedWith === null && (
          <Button onClick={() => setOpenedWith(mix)}>
            Open the locked years for this mix
          </Button>
        )}
      </div>

      {openedWith !== null && (
        <Opened t={t} mix={mix} late={mix !== openedWith} />
      )}
    </>
  )
}

function Figure({
  name,
  value,
  note,
}: {
  name: string
  value: string
  note?: string
}) {
  return (
    <div className="flex flex-col">
      <dt className="text-base leading-snug font-bold sm:text-lg">{name}</dt>
      <dd className="mt-auto font-heading text-xl leading-tight font-bold sm:text-4xl">
        {value}
        {note && (
          <span className="ml-1.5 font-sans text-base font-normal text-muted-foreground">
            {note}
          </span>
        )}
      </dd>
    </div>
  )
}

function Opened({
  t,
  mix,
  late,
}: {
  t: Facts
  mix: number
  /** The visitor turned a knob after seeing the final test. */
  late: boolean
}) {
  const answer = useRef<HTMLHeadingElement>(null)
  // The button that was pressed has gone, so hand the focus to its answer.
  useEffect(() => answer.current?.focus(), [])
  const { development: practice, final, outcome } = t
  const { winners, others } = carriedOver(t)
  return (
    <div className="mt-14">
      <h3
        ref={answer}
        tabIndex={-1}
        className="max-w-3xl text-2xl leading-tight outline-none sm:text-3xl"
      >
        In the final test, {mix === t.ours ? "our own mix" : "your mix"}{" "}
        {madeOrLost(final.returns[mix])}.
      </h3>
      <div aria-live="polite" className="mt-3 max-w-[42rem]">
        <p>
          In practice it {madeOrLost(practice.returns[mix])} and came{" "}
          {ordinal(place(practice.returns, mix))} of {count(outcome.mixes)}. In
          the final test, {span(final)}, it came{" "}
          {ordinal(place(final.returns, mix))}.
        </p>
        {late && (
          <p className="mt-2">
            <strong>You picked this one after seeing the final test.</strong> So
            the final test can no longer tell you if it is any good.
          </p>
        )}
      </div>

      <Part title="Did the best in practice stay the best?">
        <p className="max-w-[42rem]">
          No. The best of {count(outcome.mixes)}{" "}
          {madeOrLost(outcome.best_practice)} in practice. Then it{" "}
          {madeOrLost(outcome.its_final)} and came {ordinal(outcome.its_place)}.{" "}
          {outcome.top_ten_lost === 10
            ? "All ten of the best in practice lost money."
            : `Of the ten best in practice, ${outcome.top_ten_lost} lost money.`}
        </p>
        <Dots t={t} mix={mix} />
        <p className="mt-4 max-w-[42rem]">
          If practice could tell us what comes next, the dots would climb from
          bottom left to top right. They hardly do. On a scale where 1 means the
          same order in both periods and 0 means no link, they score{" "}
          {outcome.link.toFixed(2)}.
        </p>
        <p className="mt-3 max-w-[42rem]">
          Of the {count(winners.mixes)} mixes that made money in practice,{" "}
          {count(winners.made)} did so again (
          {percent(winners.made / winners.mixes, 0)}). Of the{" "}
          {count(others.mixes)} that did not, {count(others.made)} made money in
          the final test ({percent(others.made / others.mixes, 0)}).
        </p>
        <AsTable t={t} />
      </Part>

      <Part title="We looked at three sets of knobs">
        <p className="max-w-[42rem]">
          The set above is the most dramatic of the three, so do not judge by it
          alone. Here are the other two.
        </p>
        <ul className="mt-4 max-w-4xl border-t border-foreground/30">
          {t.other_sets.map((set) => (
            <li key={set.name} className="border-b border-border py-3">
              <strong className="block leading-snug">{set.name}</strong>
              The best of {count(set.mixes)} {madeOrLost(set.best_practice)} in
              practice. Then it {madeOrLost(set.its_final)} and came{" "}
              {ordinal(set.its_place)}.
              {set.its_final > 0 && " Here, tuning did no harm."}
            </li>
          ))}
        </ul>
      </Part>
    </div>
  )
}

interface Point {
  cx?: number
  cy?: number
}

const Diamond = ({ cx = 0, cy = 0 }: Point) => (
  <path
    d={`M${cx} ${cy - 10}L${cx + 10} ${cy}L${cx} ${cy + 10}L${cx - 10} ${cy}Z`}
    fill="var(--pen)"
    stroke="var(--background)"
    strokeWidth="2"
  />
)

const Square = ({ cx = 0, cy = 0 }: Point) => (
  <rect
    x={cx - 7}
    y={cy - 7}
    width="14"
    height="14"
    fill="var(--foreground)"
    stroke="var(--background)"
    strokeWidth="2"
  />
)

const Dot = ({ cx = 0, cy = 0 }: Point) => (
  <circle cx={cx} cy={cy} r="3" fill="var(--noview)" fillOpacity="0.45" />
)

// Above the 729 dots, and below their labels.
const ON_TOP = 1000

const axis = {
  type: "number",
  tickLine: false,
  axisLine: { stroke: "var(--noview)" },
  tickMargin: 8,
  tickFormatter: (v: number) => percent(v, 0),
} as const

function Dots({ t, mix }: { t: Facts; mix: number }) {
  const { development: practice, final, ours } = t
  const dots = practice.returns.map((x, i) => ({ x, y: final.returns[i] }))
  const across = niceTicks(practice.returns)
  const up = niceTicks(final.returns)
  const both = (i: number) =>
    `${signedPercent(dots[i].x)} in practice and ${signedPercent(dots[i].y)} in the final test`
  const name = (value: string, above: boolean) => ({
    value,
    position: above ? ("top" as const) : ("bottom" as const),
    offset: 12,
    fill: "var(--foreground)",
    stroke: "var(--background)",
    strokeWidth: 4,
    paintOrder: "stroke",
    fontSize: 16,
    fontWeight: 700,
  })
  const higher = dots[mix].y > dots[ours].y
  return (
    <figure className="mt-5 max-w-4xl">
      <figcaption className="text-base leading-6 text-muted-foreground">
        Each dot is one mix. Further right did better in practice. Higher up did
        better in the final test.
      </figcaption>
      <ChartContainer
        config={{}}
        role="group"
        aria-label={`Dot chart of ${count(dots.length)} mixes. ${mix === ours ? "" : `Yours: ${both(mix)}. `}Ours: ${both(ours)}. The table below gives the rest.`}
        className="mt-3 aspect-auto h-96 w-full text-sm sm:h-[30rem]"
      >
        <ScatterChart margin={{ top: 8, right: 12, bottom: 24, left: 0 }}>
          <CartesianGrid stroke="var(--grid)" />
          <XAxis
            dataKey="x"
            domain={[across[0], across[across.length - 1]]}
            ticks={across}
            label={{
              value: `Practice, ${span(practice)}`,
              position: "bottom",
              offset: 6,
              fill: "var(--foreground)",
              fontSize: 16,
            }}
            {...axis}
          />
          <YAxis
            dataKey="y"
            domain={[up[0], up[up.length - 1]]}
            ticks={up}
            width={76}
            label={{
              value: `Final test, ${span(final)}`,
              angle: -90,
              position: "insideLeft",
              offset: 14,
              fill: "var(--foreground)",
              fontSize: 16,
              style: { textAnchor: "middle" },
            }}
            {...axis}
          />
          <ReferenceLine x={0} stroke="var(--foreground)" />
          <ReferenceLine y={0} stroke="var(--foreground)" />
          <ChartTooltip
            isAnimationActive={false}
            cursor={false}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const dot = payload[0].payload as (typeof dots)[number]
              return (
                <div className="rounded-lg border border-foreground bg-popover px-3 py-2 text-base leading-6 text-foreground">
                  <TipRow name="Practice" value={dot.x} />
                  <TipRow name="Final test" value={dot.y} />
                </div>
              )
            }}
          />
          <Scatter data={dots} shape={Dot} isAnimationActive={false} />
          {mix !== ours && (
            <ReferenceDot
              {...dots[ours]}
              zIndex={ON_TOP}
              shape={Square}
              label={name("Ours", !higher)}
            />
          )}
          <ReferenceDot
            {...dots[mix]}
            zIndex={ON_TOP}
            shape={Diamond}
            label={name(mix === ours ? "You and ours" : "You", higher)}
          />
        </ScatterChart>
      </ChartContainer>
      <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-base leading-6">
        <Key mark={<Diamond cx={12} cy={12} />}>Your pick</Key>
        <Key mark={<Square cx={12} cy={12} />}>Our settings</Key>
        <Key mark={<Dot cx={12} cy={12} />}>All the other mixes</Key>
      </ul>
    </figure>
  )
}

function TipRow({ name, value }: { name: string; value: number }) {
  return (
    <p className="flex justify-between gap-4">
      {name}
      <span className="font-mono">{signedPercent(value)}</span>
    </p>
  )
}

function Key({ mark, children }: { mark: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-1.5">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0">
        {mark}
      </svg>
      {children}
    </li>
  )
}

/** The same chart for people who cannot see it, or would sooner read. */
function AsTable({ t }: { t: Facts }) {
  return (
    <details className="mt-3 max-w-3xl">
      <summary className="flex min-h-11 w-fit cursor-pointer items-center font-bold underline underline-offset-4">
        Read the chart as a table
      </summary>
      <p className="mt-1 text-base leading-6 text-muted-foreground">
        All mixes, sorted by their practice result and cut into five groups.
        Each result is the middle one of its group.
      </p>
      <Table className="mt-2">
        <TableHeader>
          <TableRow className="border-foreground/40">
            <TableHead className="pl-0 whitespace-normal">Group</TableHead>
            <TableHead className="text-right whitespace-normal">
              Practice
            </TableHead>
            <TableHead className="text-right whitespace-normal">
              Final test
            </TableHead>
            <TableHead className="pr-0 text-right whitespace-normal">
              Made money, final test
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {groups(t).map((group, i, all) => (
            <TableRow key={i}>
              <TableHead
                scope="row"
                className="pl-0 align-middle whitespace-normal"
              >
                {i === 0
                  ? "Best in practice"
                  : i === all.length - 1
                    ? "Worst in practice"
                    : ordinal(i + 1)}
              </TableHead>
              <TableCell className="text-right font-mono">
                {signedPercent(group.practice)}
              </TableCell>
              <TableCell className="text-right font-mono">
                {signedPercent(group.final)}
              </TableCell>
              <TableCell className="pr-0 text-right font-mono whitespace-nowrap">
                {count(group.made)} of {count(group.mixes)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </details>
  )
}

/** Always on the page, because our own place looks better than it is. */
function Ours({ t }: { t: Facts }) {
  const { development: practice, final, ours } = t
  const mixes = count(t.outcome.mixes)
  const near = nextTo(t.knobs, ours)
  const nearLost = lost(near.map((i) => practice.returns[i]))
  const nearMade = near.filter((i) => final.returns[i] > 0).length
  return (
    <Part title="Where did our own settings come?">
      <p className="max-w-[42rem]">
        We fixed them before the final test. In practice they came{" "}
        <strong>
          {ordinal(place(practice.returns, ours))} of {mixes}
        </strong>
        . In the final test they came{" "}
        <strong>{ordinal(place(final.returns, ours))}</strong>. That is luck,
        not proof of skill. Practice gave no sign of it, and{" "}
        {count(lost(final.returns))} of the {mixes} mixes lost money in the
        final test.
      </p>
      <p className="mt-3 max-w-[42rem]">
        The {count(near.length)} mixes one step from ours are no clearer. In
        practice, {count(nearLost)} of them lost money. In the final test,{" "}
        {count(nearMade)} made money.
      </p>
      <p className="mt-3 max-w-[42rem]">
        <strong>These years are now used up.</strong> We have looked at them
        with every mix, so they can never be used to choose settings again. Only
        new years could test a new choice.
      </p>
      <p className="mt-3 text-base leading-6 text-muted-foreground">
        {t.label}
      </p>
    </Part>
  )
}
