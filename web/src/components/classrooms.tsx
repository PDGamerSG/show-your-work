import { useEffect, useMemo, useRef, useState } from "react"
import { useReducedMotion } from "motion/react"
import { Lesson } from "@/components/lesson"
import { VerdictMark } from "@/components/marks"
import { Section } from "@/components/section"
import { Await } from "@/components/states"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { averageGrowth, gap, place, points, shuffled } from "@/lib/classroom"
import { load } from "@/lib/data"
import { count, percent, plural } from "@/lib/format"
import { histogram, verdictKind } from "@/lib/lineup"
import type { Classroom, Programme, SchoolClass } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"

const SHUFFLES = 5
const SHUFFLE_MS = 800

type Tested = Extract<Programme, { verdict: string }>

export function Classrooms() {
  const data = useData("classroom", load.classroom)
  return (
    <Section
      id="classrooms"
      title="Did the programme work, or did we get lucky?"
      intro={
        <p>
          A school leader can ask the same question about a new programme. Here
          are three invented ones.{" "}
          <strong>All schools, classes and scores are made-up data.</strong>
        </p>
      }
    >
      <Await from={data} what="the school examples" height={560}>
        {(classroom) => (
          <>
            <Examples classroom={classroom} />
            <Trap trap={classroom.trap} />
          </>
        )}
      </Await>
      <Lesson />
      <p className="mt-8 max-w-[42rem] text-muted-foreground">
        This is a small version of a known idea in education research, the
        permutation test. It is not new. Not tested with students.
      </p>
    </Section>
  )
}

function Examples({ classroom }: { classroom: Classroom }) {
  const { examples, pupils_per_class: pupils } = classroom
  // One scale for all three, so the examples can be compared.
  const growth = examples.flatMap((e) => e.classes.map((c) => c.growth))
  const range: [number, number] = [
    Math.min(0, Math.floor(Math.min(...growth))),
    Math.ceil(Math.max(...growth)) + 1,
  ]
  return (
    <Tabs defaultValue={examples[0]?.name} className="max-w-3xl gap-5">
      <TabsList
        variant="line"
        aria-label="Made-up programme"
        className="w-full max-w-xl justify-start border-b border-foreground/30 p-0"
      >
        {examples.map((e) => (
          <TabsTrigger
            key={e.name}
            value={e.name}
            className="px-1 max-sm:leading-tight max-sm:whitespace-normal sm:px-3"
          >
            {e.name}
          </TabsTrigger>
        ))}
      </TabsList>
      {examples.map((e) => (
        <TabsContent key={e.name} value={e.name}>
          {e.verdict === null ? (
            <Refused
              programme={e}
              reason={e.reason}
              range={range}
              pupils={pupils}
            />
          ) : (
            <Test programme={e} range={range} pupils={pupils} />
          )}
        </TabsContent>
      ))}
    </Tabs>
  )
}

interface ExampleProps<P> {
  programme: P
  range: [number, number]
  pupils: number
}

function Test({ programme, range, pupils }: ExampleProps<Tested>) {
  const still = useReducedMotion()
  const real = programme.classes.map((c) => c.joined)
  const [labels, setLabels] = useState(real)
  const [mine, setMine] = useState<number[]>([])
  const [left, setLeft] = useState(0)
  const [open, setOpen] = useState(false)
  const verdict = useRef<HTMLParagraphElement>(null)
  const joined = real.filter(Boolean).length
  const beaten = mine.filter((fake) => fake < programme.gap).length

  function shuffleOnce() {
    const next = shuffled(real)
    setLabels(next)
    setMine((all) => [...all, gap(programme.classes, next)])
  }

  function start() {
    shuffleOnce()
    // With reduced motion, one press makes one fake and nothing moves by itself.
    setLeft(still ? 0 : SHUFFLES - 1)
  }

  function showAll() {
    setLeft(0)
    setLabels(real)
    setOpen(true)
  }

  function startAgain() {
    setMine([])
    setOpen(false)
  }

  useEffect(() => {
    if (left === 0) return
    const timer = setTimeout(() => {
      shuffleOnce()
      setLeft(left - 1)
    }, SHUFFLE_MS)
    return () => clearTimeout(timer)
    // One step per value of `left`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left])

  // The button that was pressed is gone, so the focus moves to the answer.
  useEffect(() => {
    if (open) verdict.current?.focus()
  }, [open])

  return (
    <div>
      <p className="max-w-[42rem]">
        We drew lots, and {joined} of {real.length} classes joined. They grew{" "}
        <strong>{programme.gap.toFixed(1)} points more</strong> than the rest.
      </p>
      <Marks
        classes={programme.classes}
        labels={labels}
        range={range}
        pupils={pupils}
        fake={mine.length > 0 && !open}
      />
      <p className="mt-5 max-w-[42rem]">
        Could luck do that? Keep the scores, and move the “joined” label at
        random.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {open ? (
          <Button variant="outline" onClick={startAgain}>
            Start again
          </Button>
        ) : (
          <Button
            variant={mine.length ? "outline" : "default"}
            aria-disabled={left > 0}
            onClick={() => left === 0 && start()}
          >
            {mine.length ? "Shuffle again" : "Shuffle the labels"}
          </Button>
        )}
        {mine.length > 0 && !open && (
          <Button onClick={showAll}>
            Show all {count(programme.fakes.length)} fakes
          </Button>
        )}
      </div>
      <p aria-live="polite" className="mt-3 empty:hidden">
        {mine.length > 0 &&
          left === 0 &&
          !open &&
          `The real gap beat ${beaten} of your ${plural(mine.length, "fake")}. The marks above show the last one.`}
      </p>
      {mine.length > 0 && (
        <Gaps programme={programme} mine={mine} open={open} />
      )}
      {open && (
        <div className="mt-5">
          <p
            ref={verdict}
            tabIndex={-1}
            className="flex items-center gap-2.5 font-heading text-3xl leading-tight font-extrabold tracking-tight outline-none"
          >
            <VerdictMark
              kind={verdictKind(programme.verdict)}
              className="size-7"
            />
            {programme.verdict}
          </p>
          <p className="mt-2 max-w-[42rem]">
            The real gap beat {count(programme.fakes_beaten)} of{" "}
            {count(programme.fakes.length)} fakes. To say “better than luck”, we
            ask for at least 950. {truth(programme)}
          </p>
        </div>
      )}
    </div>
  )
}

function truth({ name, effect, gap: found }: Tested): string {
  const known = "We invented the scores, so we know the truth:"
  return effect === 0
    ? `${known} the ${name.toLowerCase()} does nothing. The ${found.toFixed(1)} points were luck. We chose this example because it looks good.`
    : `${known} the ${name.toLowerCase()} add ${effect} points. This is fair because we drew lots. If classes volunteer, the keen ones may grow more anyway, and no shuffle can fix that.`
}

function Refused({
  programme,
  reason,
  range,
  pupils,
}: ExampleProps<Programme> & { reason: string }) {
  const { classes } = programme
  return (
    <div>
      <p className="max-w-[42rem]">
        All {classes.length} classes joined, and they grew{" "}
        <strong>{averageGrowth(classes).toFixed(1)} points</strong> on average.
        That sounds good.
      </p>
      <Marks
        classes={classes}
        labels={classes.map((c) => c.joined)}
        range={range}
        pupils={pupils}
      />
      <p className="mt-6 flex items-center gap-2.5 font-heading text-3xl leading-tight font-extrabold tracking-tight">
        <VerdictMark kind="unsure" className="size-7" />
        No verdict
      </p>
      <p className="mt-2 max-w-[42rem]">
        {reason} There is no label to shuffle, so we refuse to answer. We
        invented the scores, so we know the truth: this programme adds{" "}
        {programme.effect} points. Pupils grow anyway.
      </p>
      <p className="mt-3 max-w-[42rem]">
        We also refuse when only one class joined. A good programme and a good
        teacher would look the same.
      </p>
    </div>
  )
}

/** One mark is one class. A mark never moves sideways: only its label changes. */
function Marks({
  classes,
  labels,
  range,
  pupils,
  fake = false,
}: {
  classes: SchoolClass[]
  labels: boolean[]
  range: [number, number]
  pupils: number
  fake?: boolean
}) {
  const rows = [true, false].map((label) => {
    const inside = classes.filter((_, i) => labels[i] === label)
    return {
      name: (label ? "Joined" : "Not joined") + (fake ? ", fake label" : ""),
      inside,
      average: inside.length ? averageGrowth(inside) : null,
    }
  })
  const ticks = [0, 5, 10, 15].filter((t) => t >= range[0] && t <= range[1])
  const words = rows
    .map(
      ({ name, inside }) =>
        `${name}: ${inside.map((c) => `${c.name} ${points(c.growth)}`).join(", ") || "no class"}.`
    )
    .join(" ")
  return (
    <figure className="mt-4">
      <figcaption className="text-base leading-6 text-muted-foreground">
        Growth in one term, in test points. One mark is one class of {pupils}.
        The upright line is the average.
      </figcaption>
      <div role="img" aria-label={words} className="relative mt-2 h-32">
        {rows.map(({ name, average }, row) => (
          <div
            key={name}
            className="absolute inset-x-0 h-16"
            style={{ top: row * 64 }}
          >
            <p className="flex justify-between text-base leading-7">
              <span className="font-bold">{name}</span>
              <span className="font-mono">
                {average === null ? "no class" : `average ${points(average)}`}
              </span>
            </p>
            <div className="absolute inset-x-0 top-[45px] border-t border-rule" />
            {average !== null && (
              <div
                className="absolute top-[31px] h-7 w-[3px] -translate-x-1/2 bg-foreground"
                style={{ left: place(average, range) }}
              />
            )}
          </div>
        ))}
        {classes.map((c, i) => (
          <span
            key={c.name}
            className={cn(
              "absolute top-[37px] size-4 rounded-full border-2 transition-transform duration-500 motion-reduce:transition-none",
              labels[i]
                ? "border-background bg-foreground"
                : "border-noview bg-background"
            )}
            style={{
              left: place(c.growth, range),
              transform: `translate(-50%, ${labels[i] ? 0 : 64}px)`,
            }}
          />
        ))}
      </div>
      <Axis ticks={ticks} range={range} />
    </figure>
  )
}

/** The gap of every fake on one line, with the real gap marked. */
function Gaps({
  programme,
  mine,
  open,
}: {
  programme: Tested
  mine: number[]
  open: boolean
}) {
  const { fakes, gap: real } = programme
  const bins = useMemo(() => histogram(fakes, real, 30), [fakes, real])
  const end = Math.ceil(Math.max(real, ...fakes.map(Math.abs)))
  const range: [number, number] = [-end, end]
  const tallest = Math.max(...bins.map((b) => b.count))
  return (
    <figure className="mt-4">
      <figcaption className="text-base leading-6 text-muted-foreground">
        Gap between joined and not joined, in points.{" "}
        {open
          ? `All ${count(fakes.length)} fakes.`
          : "Each short line is one of your fakes."}
      </figcaption>
      <div
        role="img"
        aria-label={`The real gap is ${points(real)}. ${mine.length ? `Your fakes: ${mine.map(points).join(", ")}.` : "No fakes yet."}`}
        className="relative mt-2 h-24 border-b border-noview"
      >
        {open &&
          bins.map((b) => (
            <div
              key={b.from}
              className={cn(
                "absolute bottom-0 border-r border-background",
                b.beatReal ? "bg-noview" : "bg-pencil"
              )}
              style={{
                left: place(b.from, range),
                width: `${((b.to - b.from) / (2 * end)) * 100}%`,
                height: `${(b.count / tallest) * 68}%`,
              }}
            />
          ))}
        {!open &&
          mine.map((fake, i) => (
            <div
              key={i}
              className="absolute bottom-0 h-8 w-[3px] -translate-x-1/2 bg-noview"
              style={{ left: place(fake, range) }}
            />
          ))}
        <div
          className="absolute bottom-0 h-full w-[3px] -translate-x-1/2 bg-foreground"
          style={{ left: place(real, range) }}
        />
        <p
          className="absolute top-0 -translate-x-full pr-2.5 text-base leading-6 font-bold whitespace-nowrap"
          style={{ left: place(real, range) }}
        >
          Real gap {points(real)}
        </p>
      </div>
      <Axis
        ticks={[-5, 0, 5].filter((t) => Math.abs(t) <= end)}
        range={range}
        signed
      />
    </figure>
  )
}

function Axis({
  ticks,
  range,
  signed = false,
}: {
  ticks: number[]
  range: [number, number]
  signed?: boolean
}) {
  return (
    <div
      aria-hidden="true"
      className="relative h-6 font-mono text-sm leading-6"
    >
      {ticks.map((t) => (
        <span
          key={t}
          className="absolute -translate-x-1/2"
          style={{ left: place(t, range) }}
        >
          {signed ? points(t).replace(".0", "") : t}
        </span>
      ))}
    </div>
  )
}

function Trap({ trap }: { trap: Classroom["trap"] }) {
  const rows = [
    ["Moving whole classes", trap.by_class],
    ["Moving single pupils", trap.by_pupil],
  ] as const
  return (
    <details className="mt-10 max-w-3xl">
      <summary className="cursor-pointer font-heading text-xl leading-snug font-bold text-balance">
        The easy mistake: moving pupils calls luck a success{" "}
        {percent(trap.by_pupil.rate, 0)} of the time, not{" "}
        {percent(trap.by_class.rate, 0)}
      </summary>
      <p className="mt-3 max-w-[42rem]">
        A class shares one teacher and one room, so its pupils rise and fall
        together. We tested {count(trap.worlds)} invented programmes that do
        nothing. A fair test calls about 5% of them a success.
      </p>
      <dl className="mt-3 border-t border-foreground/30">
        {rows.map(([name, share]) => (
          <div
            key={name}
            className="flex flex-wrap items-baseline justify-between gap-x-6 border-b border-foreground/30 py-1.5"
          >
            <dt>{name}</dt>
            <dd>
              <strong>{percent(share.rate)} called a success</strong>{" "}
              <span className="text-base whitespace-nowrap text-muted-foreground">
                likely range {percent(share.low)} to {percent(share.high)}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </details>
  )
}
