import { useMemo, useRef, useState } from "react"
import { motion, useReducedMotion } from "motion/react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"
import { Section } from "@/components/section"
import { VerdictMark } from "@/components/marks"
import { Await, Nothing } from "@/components/states"
import { Button } from "@/components/ui/button"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { load } from "@/lib/data"
import { count, percent, signedPercent } from "@/lib/format"
import {
  curvePath,
  guessResult,
  histogram,
  LETTERS,
  sharedRange,
  shuffled,
  oneYearNote,
  verdictKind,
  verdictReason,
} from "@/lib/lineup"
import { niceTicks } from "@/lib/results"
import type { Factor, Lineup as LineupData, Num, Period } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"

const W = 240
const H = 120
const INK_SECONDS = 1.1

export function Lineup({ period }: { period: Period }) {
  const data = useData(`lineup/${period}`, () =>
    Promise.all([load.lineup(period), load.factors(period)]).then(
      ([lineups, factors]) => ({
        lineups: lineups.map((lineup) => shuffled(lineup)),
        factors,
      })
    )
  )
  const sample = data.status === "ready" ? data.data.lineups[0] : undefined
  return (
    <Section
      id="lineup"
      beforeTitle={
        <p className="mb-2">A fake moves the votes to other days.</p>
      }
      title="Which curve is real?"
      intro={<p>Each curve shows how much the factor added to profit.</p>}
      first
      notes={[
        ["Fakes made", sample ? count(sample.all_fakes?.length) : "…"],
        ["Fakes shown", sample ? count(sample.curves.length - 1) : "…"],
        ["Picked by", "a fixed seed"],
        ["Order", "new each visit"],
      ]}
    >
      <Await from={data} what="the lineup" height={520}>
        {({ lineups, factors }) =>
          lineups.length === 0 ? (
            <Nothing title="No lineup yet">
              The fakes have not been run for this period.
            </Nothing>
          ) : (
            <Factors key={period} lineups={lineups} factors={factors} />
          )
        }
      </Await>
    </Section>
  )
}

function Factors({
  lineups,
  factors,
}: {
  lineups: LineupData[]
  factors: Factor[]
}) {
  const [current, setCurrent] = useState<string>(lineups[0].factor)
  const [guesses, setGuesses] = useState<Record<string, number>>({})
  const list = useRef<HTMLDivElement>(null)
  const next = lineups.find(
    (l) => guesses[l.factor] === undefined && l.factor !== current
  )
  const nameOf = (id: string) =>
    factors.find((f) => f.factor === id)?.name ?? id

  // The button that was pressed is about to vanish, so hand the focus to the new tab.
  function goTo(factor: string) {
    setCurrent(factor)
    list.current
      ?.querySelector<HTMLElement>(`[data-factor="${factor}"]`)
      ?.focus()
  }

  return (
    <Tabs
      value={current}
      onValueChange={(value) => setCurrent(String(value))}
      className="gap-5"
    >
      <TabsList
        ref={list}
        variant="line"
        aria-label="Factor"
        className="w-full max-w-xl justify-start border-b border-foreground/30 p-0"
      >
        {lineups.map((l) => (
          <TabsTrigger
            key={l.factor}
            value={l.factor}
            data-factor={l.factor}
            className="px-1 sm:px-3"
          >
            {nameOf(l.factor)}
          </TabsTrigger>
        ))}
      </TabsList>
      {lineups.map((l) => (
        <TabsContent key={l.factor} value={l.factor}>
          <Panels
            lineup={l}
            factor={factors.find((f) => f.factor === l.factor)}
            guess={guesses[l.factor]}
            onGuess={(i) => setGuesses((all) => ({ ...all, [l.factor]: i }))}
            next={
              next && { name: nameOf(next.factor), go: () => goTo(next.factor) }
            }
          />
        </TabsContent>
      ))}
    </Tabs>
  )
}

interface PanelsProps {
  lineup: LineupData
  factor: Factor | undefined
  guess: number | undefined
  onGuess: (index: number) => void
  next: { name: string; go: () => void } | undefined
}

function Panels({ lineup, factor, guess, onGuess, next }: PanelsProps) {
  const still = useReducedMotion()
  // Coming back to a tab that was already answered shows the answer at once.
  const [answeredBefore] = useState(guess !== undefined)
  const animate = !still && !answeredBefore
  const range = useMemo(() => sharedRange(lineup.curves), [lineup])
  const paths = useMemo(
    () => lineup.curves.map((c) => curvePath(c, range, W, H)),
    [lineup, range]
  )
  const open = guess !== undefined
  const zero = H - ((0 - range[0]) / (range[1] - range[0])) * H
  const first = lineup.dates[0]?.slice(0, 4)
  const last = lineup.dates.at(-1)?.slice(0, 4)

  return (
    <div>
      {factor && (
        <p className="mb-4 max-w-[42rem]">
          <strong>{factor.name}:</strong> {factor.question}{" "}
          {!open && "Pick the curve you think is real."}
        </p>
      )}
      <div
        role="group"
        aria-label="Six curves"
        data-tour-control
        className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4"
      >
        {lineup.curves.map((curve, i) => {
          const real = open && i === lineup.real_index
          const picked = guess === i
          return (
            <button
              key={i}
              type="button"
              // Stays focusable after the answer, so a keyboard user does not lose their place.
              aria-disabled={open}
              aria-pressed={picked}
              aria-label={panelLabel(
                i,
                curve,
                open ? (real ? "real" : "fake") : null,
                picked
              )}
              onClick={() => !open && onGuess(i)}
              className={cn(
                "group relative rounded-lg border bg-background p-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring",
                open
                  ? "cursor-default border-border"
                  : "cursor-pointer border-noview hover:border-foreground hover:ring-1 hover:ring-foreground",
                real && "border-foreground ring-1 ring-foreground"
              )}
            >
              <span className="flex items-baseline justify-between text-base leading-6">
                <span className="font-heading font-bold">{LETTERS[i]}</span>
                {open && (
                  <span
                    className={cn(
                      "text-right",
                      real ? "font-bold" : "text-muted-foreground"
                    )}
                  >
                    {real
                      ? picked
                        ? "Real, your pick"
                        : "Real"
                      : picked
                        ? "Fake, your pick"
                        : "Fake"}
                  </span>
                )}
              </span>
              <svg
                viewBox={`0 0 ${W} ${H}`}
                preserveAspectRatio="none"
                aria-hidden="true"
                className="mt-1 block h-20 w-full overflow-visible sm:h-28"
              >
                <line
                  x1="0"
                  x2={W}
                  y1={zero}
                  y2={zero}
                  stroke="var(--rule)"
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  d={paths[i]}
                  fill="none"
                  strokeWidth="1.75"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  className="transition-[stroke] duration-500 motion-reduce:transition-none"
                  stroke={open ? "var(--pencil)" : "var(--noview)"}
                />
                {real && (
                  <motion.path
                    d={paths[i]}
                    fill="none"
                    stroke="var(--foreground)"
                    strokeWidth="3"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                    // Drawn left to right, as a pen would.
                    initial={
                      animate ? { clipPath: "inset(-10% 100% -10% 0%)" } : false
                    }
                    animate={{ clipPath: "inset(-10% -2% -10% 0%)" }}
                    transition={{
                      duration: INK_SECONDS,
                      ease: [0.45, 0, 0.3, 1],
                    }}
                  />
                )}
              </svg>
            </button>
          )
        })}
      </div>
      <p className="mt-3 text-base leading-6 text-muted-foreground">
        All six share one scale, from {signedPercent(range[0])} to{" "}
        {signedPercent(range[1])}. Left to right is {first} to {last}. The flat
        line is zero.
      </p>
      <div aria-live="polite">
        {open && (
          <motion.div
            initial={animate ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            transition={{ delay: INK_SECONDS * 0.8, duration: 0.4 }}
          >
            <Answer lineup={lineup} factor={factor} guess={guess} next={next} />
          </motion.div>
        )}
      </div>
    </div>
  )
}

function panelLabel(
  i: number,
  curve: Num[],
  truth: "real" | "fake" | null,
  picked: boolean
): string {
  const values = curve.filter((x): x is number => x !== null)
  const shape = values.length
    ? `ends at ${signedPercent(values.at(-1))}, lowest ${signedPercent(Math.min(...values))}, highest ${signedPercent(Math.max(...values))}`
    : "no data"
  return `Curve ${LETTERS[i]}: ${shape}${truth ? `. This one is ${truth}` : ""}${picked ? ". Your pick" : ""}`
}

function OneYear({ factor }: { factor: Factor }) {
  const note = oneYearNote(factor.best_year, factor.best_year_share)
  if (!note) return null
  return (
    <p className="mt-3 max-w-[42rem]">
      <strong>But look again.</strong> {note}
    </p>
  )
}

function Answer({
  lineup,
  factor,
  guess,
  next,
}: Omit<PanelsProps, "onGuess" | "guess"> & { guess: number }) {
  const right = guess === lineup.real_index
  return (
    <div className="mt-8">
      <p className="max-w-[42rem]">
        <strong>{right ? "Right." : "Not this time."}</strong>{" "}
        {guessResult(guess, lineup.real_index)} One guess proves nothing: anyone
        has a 1 in 6 chance.
        {factor &&
          factor.fakes_beaten !== null &&
          ` So we checked it against all ${count(factor.fakes)} fakes.`}
      </p>
      {factor ? (
        <>
          <div className="mt-7 flex items-center gap-3">
            <VerdictMark
              kind={verdictKind(factor.verdict)}
              className="size-9"
            />
            <p className="font-heading text-4xl leading-none font-extrabold tracking-tight sm:text-5xl">
              {factor.verdict}
            </p>
          </div>
          <p className="mt-4 max-w-[42rem]">
            {factor.fakes_beaten === null
              ? "There is no fake test for this factor in this period."
              : `The real ${factor.name} beat ${count(factor.fakes_beaten)} of ${count(factor.fakes)} fakes. ${verdictReason(factor.verdict)}`}
          </p>
          <OneYear factor={factor} />
          <Fakes fakes={lineup.all_fakes} factor={factor} />
        </>
      ) : (
        <p className="mt-4">
          The verdict for this factor is missing from factors.json.
        </p>
      )}
      {next && (
        <Button className="mt-6" onClick={next.go}>
          Try the next one: {next.name}
        </Button>
      )}
    </div>
  )
}

function Fakes({ fakes, factor }: { fakes: Num[]; factor: Factor }) {
  const real = factor.removal_lift
  const bins = useMemo(
    () => (real === null ? [] : histogram(fakes, real)),
    [fakes, real]
  )
  if (real === null || bins.length === 0) return null

  // A stepped outline: each row holds until the next one starts.
  const rows = bins.map((b, i) => ({
    x: b.from,
    to: b.to,
    count: b.count,
    lost: b.beatReal ? (bins[i - 1]?.beatReal === false ? 0 : null) : b.count,
    won: b.beatReal ? b.count : null,
  }))
  const end = bins[bins.length - 1]
  rows.push({
    x: end.to,
    to: end.to,
    count: 0,
    lost: end.beatReal ? null : 0,
    won: end.beatReal ? 0 : null,
  })
  const low = Math.min(bins[0].from, real)
  const high = Math.max(end.to, real)
  const air = (high - low) * 0.04
  const ticks = niceTicks([low, high], 6).filter(
    (t) => t >= low - air && t <= high + air
  )
  const labelLeft = (real - low) / (high - low) > 0.55
  const better = bins.reduce((n, b) => n + (b.beatReal ? b.count : 0), 0)

  return (
    <figure className="mt-7" aria-live="off">
      <figcaption className="max-w-[42rem] font-bold">
        Extra profit a year from all {count(fakes.length)} fakes, with the real
        one marked
      </figcaption>
      <ChartContainer
        config={{}}
        className="mt-2 aspect-auto h-60 w-full text-sm"
        aria-label={`Histogram. The real result is ${signedPercent(real, 2)} a year. ${better} fakes did as well or better.`}
        role="group"
      >
        <AreaChart
          data={rows}
          margin={{ top: 28, right: 24, bottom: 4, left: 24 }}
        >
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis
            dataKey="x"
            type="number"
            domain={[low - air, high + air]}
            ticks={ticks}
            tickFormatter={(x: number) => signedPercent(x)}
            tickLine={false}
            minTickGap={24}
            axisLine={{ stroke: "var(--noview)" }}
          />
          <YAxis hide domain={[0, "dataMax"]} />
          <ChartTooltip
            cursor={false}
            isAnimationActive={false}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as
                (typeof rows)[number] | undefined
              if (!active || !row || row.x === row.to) return null
              return (
                <div className="rounded-lg border border-foreground bg-popover px-3 py-2 text-base leading-6">
                  <strong>{row.count}</strong>{" "}
                  {row.count === 1 ? "fake" : "fakes"} from{" "}
                  {signedPercent(row.x, 2)} to {signedPercent(row.to, 2)}
                </div>
              )
            }}
          />
          <Area
            dataKey="lost"
            type="stepAfter"
            stroke="var(--noview)"
            strokeWidth={1.5}
            fill="var(--pencil)"
            fillOpacity={0.75}
            isAnimationActive={false}
            activeDot={false}
          />
          <Area
            dataKey="won"
            type="stepAfter"
            stroke="none"
            fill="var(--noview)"
            fillOpacity={1}
            isAnimationActive={false}
            activeDot={false}
          />
          <ReferenceLine
            x={real}
            stroke="var(--foreground)"
            strokeWidth={3}
            label={{
              value: `Real: ${signedPercent(real, 2)}`,
              position: labelLeft ? "insideTopRight" : "insideTopLeft",
              dy: -26,
              fill: "var(--foreground)",
              fontSize: 16,
              fontWeight: 700,
              offset: 8,
            }}
          />
        </AreaChart>
      </ChartContainer>
      <p className="mt-2 text-base leading-6 text-muted-foreground">
        Light bars are fakes that did worse than the real one. Dark bars are
        fakes that did as well or better: {count(better)} of{" "}
        {count(fakes.length)}, or {percent(better / fakes.length)}.
      </p>
    </figure>
  )
}
