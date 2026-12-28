import { useState } from "react"
import {
  CartesianGrid,
  ReferenceDot,
  ReferenceLine,
  Scatter,
  ScatterChart,
  XAxis,
  YAxis,
} from "recharts"
import { Diamond, Key, Square, type Point } from "@/components/marks"
import { Part, Section } from "@/components/section"
import { Await } from "@/components/states"
import { Button } from "@/components/ui/button"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { count, percent, signedPercent } from "@/lib/format"
import {
  changes,
  januaryTitle,
  learnedAnswer,
  learnedRows,
  learnedTitle,
  linkWords,
  loadTextbook,
  lossLimit,
  luckSentence,
  luckTitle,
  outOf100,
  placeIn,
  ranking,
  ruleSentences,
  textbookTitle,
  topTen,
  type Textbook as Facts,
  type TestPeriod,
} from "@/lib/lab-textbook"
import { niceTicks } from "@/lib/results"
import { madeOrLost, ordinal } from "@/lib/tuning"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"

export function Textbook() {
  const data = useData("lab/textbook", loadTextbook)
  const facts = data.status === "ready" ? data.data : null
  return (
    <Section
      id="textbook"
      lines={[4, 2]}
      title={facts ? textbookTitle(facts) : "Do textbook trading rules work?"}
      intro={
        <p>
          Books are full of simple trading rules. We wrote down a list of them
          before we saw any result, and traded each one with our sizes, stop and
          costs. <a href="#tuning">Tuning</a> turned the knobs of our own rules.
          This is about other people's rules.
        </p>
      }
      notes={
        facts
          ? [
              ["Rules tried", count(facts.outcome.tries)],
              ["Families", count(facts.families.length)],
              ["Looked at after the result", "Yes"],
            ]
          : []
      }
    >
      <Await from={data} what="the textbook rules" height={[5281, 3994]}>
        {(t) => (
          <>
            <Pick t={t} />
            <Januaries t={t} />
            <Luck t={t} />
            <Learned t={t} />
            <Ours t={t} />
          </>
        )}
      </Await>
    </Section>
  )
}

const span = (t: Facts, period: TestPeriod) => t.years[period].join(" to ")

function Pick({ t }: { t: Facts }) {
  const order = ranking(t, "development")
  const [picked, setPicked] = useState(t.outcome.best)
  const at = order.indexOf(picked)
  const { outcome } = t
  return (
    <Part title="Pick a rule and see what it did next">
      <Label htmlFor="textbook-rule">Rule</Label>
      <select
        id="textbook-rule"
        value={picked}
        onChange={(event) => setPicked(Number(event.target.value))}
        className="mt-2 h-11 w-full max-w-[42rem] min-w-0 rounded-lg border border-input bg-raised px-3 text-[1rem] outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring"
      >
        {t.families.map((family) => (
          <optgroup key={family.id} label={family.name}>
            {t.rules.map(
              (rule, i) =>
                rule.family === family.id && (
                  <option key={rule.name} value={i}>
                    {rule.name}
                  </option>
                )
            )}
          </optgroup>
        ))}
      </select>
      <div className="mt-3 flex flex-wrap gap-3">
        <Button variant="outline" onClick={() => setPicked(order[0])}>
          Best in practice
        </Button>
        <Button
          variant="outline"
          disabled={at === order.length - 1}
          onClick={() => setPicked(order[at + 1])}
        >
          Next best in practice
        </Button>
      </div>
      <p role="status" className="mt-4 min-h-40 max-w-[42rem] sm:min-h-20">
        {ruleSentences(t, picked).join(" ")}
      </p>
      <Dots t={t} picked={picked} onPick={setPicked} />

      <p className="mt-5 max-w-[42rem]">
        <strong>{topTen(t)}</strong> Of all {count(outcome.tries)} rules,{" "}
        {count(outcome.made[0])} made money in practice and{" "}
        {count(outcome.made[1])} in the final test. The middle rule{" "}
        {madeOrLost(outcome.middle[0])}, then {madeOrLost(outcome.middle[1])}.
      </p>
      <p className="mt-3 max-w-[42rem]">
        On a scale where 1 means the same order in both periods and 0 means no
        link, the rules score {outcome.link.toFixed(2).replace("-", "−")},{" "}
        {linkWords(outcome.link)}. {lossLimit(t)}
      </p>
      <Families t={t} family={t.rules[picked].family} />
      <AllRules t={t} order={order} picked={picked} />
    </Part>
  )
}

const Dot = ({ cx = 0, cy = 0 }: Point) => (
  <g className="cursor-pointer">
    {/* Room for a finger around a small dot. */}
    <circle cx={cx} cy={cy} r="8" fill="transparent" />
    <circle cx={cx} cy={cy} r="4.5" fill="var(--noview)" fillOpacity="0.6" />
  </g>
)

const Ring = ({ cx = 0, cy = 0 }: Point) => (
  <g className="cursor-pointer">
    <circle cx={cx} cy={cy} r="8" fill="transparent" />
    <circle
      cx={cx}
      cy={cy}
      r="5"
      fill="var(--background)"
      stroke="var(--foreground)"
      strokeWidth="2"
    />
  </g>
)

// Above the dots.
const ON_TOP = 1000

const axis = {
  type: "number",
  tickLine: false,
  axisLine: { stroke: "var(--noview)" },
  tickMargin: 8,
  tickFormatter: (v: number) => percent(v, 0),
} as const

interface Spot {
  rule: number
  name: string
  x: number
  y: number
}

function Dots({
  t,
  picked,
  onPick,
}: {
  t: Facts
  picked: number
  onPick: (rule: number) => void
}) {
  const spots: Spot[] = t.rules.map((rule, i) => ({
    rule: i,
    name: rule.name,
    x: rule.development.total_return,
    y: rule.final.total_return,
  }))
  const ours = {
    x: t.ours.development.total_return,
    y: t.ours.final.total_return,
  }
  const you = spots[picked]
  const { family } = t.rules[picked]
  const isFamily = (spot: Spot) => t.rules[spot.rule].family === family
  const across = niceTicks([ours.x, ...spots.map((spot) => spot.x)])
  const up = niceTicks([ours.y, ...spots.map((spot) => spot.y)])
  const both = ({ x, y }: { x: number; y: number }) =>
    `${signedPercent(x)} in practice and ${signedPercent(y)} in the final test`
  const choose = (point: unknown) => {
    const spot = (point as { payload?: Spot }).payload
    if (spot) onPick(spot.rule)
  }
  return (
    <figure className="mt-4 max-w-4xl">
      <figcaption className="text-base leading-6 text-muted-foreground">
        Each dot is one rule. Further right did better in practice. Higher up
        did better in the final test. Press a dot to pick it.
      </figcaption>
      <ChartContainer
        config={{}}
        role="group"
        aria-label={`Dot chart of ${count(spots.length)} rules. Your pick: ${both(you)}. Our own system: ${both(ours)}. The table of all rules below gives the rest.`}
        className="mt-3 aspect-auto h-96 w-full text-sm sm:h-[30rem]"
      >
        <ScatterChart
          accessibilityLayer={false}
          margin={{ top: 8, right: 12, bottom: 24, left: 0 }}
        >
          <CartesianGrid stroke="var(--grid)" />
          <XAxis
            dataKey="x"
            domain={[across[0], across[across.length - 1]]}
            ticks={across}
            label={{
              value: `Practice, ${span(t, "development")}`,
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
              value: `Final test, ${span(t, "final")}`,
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
              const spot = payload[0].payload as Spot
              return (
                <div className="max-w-40 rounded-lg border border-input bg-popover px-3 py-2 text-base leading-6 text-foreground shadow-xl shadow-black/40 sm:max-w-64">
                  <p className="font-bold">{spot.name}</p>
                  <TipRow name="Practice" value={spot.x} />
                  <TipRow name="Final test" value={spot.y} />
                </div>
              )
            }}
          />
          <Scatter
            data={spots.filter((spot) => !isFamily(spot))}
            shape={Dot}
            onClick={choose}
            isAnimationActive={false}
          />
          <Scatter
            data={spots.filter(isFamily)}
            shape={Ring}
            onClick={choose}
            isAnimationActive={false}
          />
          <ReferenceDot {...ours} zIndex={ON_TOP} shape={Square} />
          <ReferenceDot x={you.x} y={you.y} zIndex={ON_TOP} shape={Diamond} />
        </ScatterChart>
      </ChartContainer>
      <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-base leading-6">
        <Key mark={<Diamond cx={12} cy={12} />}>Your pick</Key>
        <Key mark={<Ring cx={12} cy={12} />}>Its family</Key>
        <Key mark={<Dot cx={12} cy={12} />}>Other rules</Key>
        <Key mark={<Square cx={12} cy={12} />}>Our own system</Key>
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

const number =
  "px-1 py-2.5 text-right font-mono align-middle whitespace-nowrap sm:px-3"
const head = "px-1 text-right whitespace-normal sm:px-3"
const first = "pl-0 align-middle leading-snug whitespace-normal"

function Heads({ names }: { names: string[] }) {
  return (
    <TableHeader>
      <TableRow className="border-foreground/40">
        {names.map((name, i) => (
          <TableHead
            key={name}
            className={cn(
              i === 0 ? "pl-0 whitespace-normal" : head,
              i === names.length - 1 && "pr-0 sm:pr-0"
            )}
          >
            {name}
          </TableHead>
        ))}
      </TableRow>
    </TableHeader>
  )
}

function Families({ t, family }: { t: Facts; family: string }) {
  return (
    <>
      <h4 className="mt-8 text-lg leading-tight">Family by family</h4>
      <p className="mt-2 max-w-[42rem]">
        The middle rule of a family is a fairer guide than its best one. A lucky
        member cannot lift it.
      </p>
      <Table className="mt-3">
        <Heads
          names={[
            "Family",
            "Middle, practice",
            "Middle, final",
            "Made money, final",
          ]}
        />
        <TableBody>
          {t.families.map((f) => (
            <TableRow key={f.id}>
              <TableHead
                scope="row"
                className={cn(first, f.id === family && "font-bold")}
              >
                {f.name}
                {f.id === family && (
                  <span className="sr-only">, the family of your pick</span>
                )}
                <span className="hidden text-base font-normal text-muted-foreground sm:block">
                  {f.about}
                </span>
              </TableHead>
              <TableCell className={number}>
                {signedPercent(f.middle[0])}
              </TableCell>
              <TableCell className={number}>
                {signedPercent(f.middle[1])}
              </TableCell>
              <TableCell className={cn(number, "pr-0 sm:pr-0")}>
                {f.made[1]} of {f.rules}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  )
}

function AllRules({
  t,
  order,
  picked,
}: {
  t: Facts
  order: number[]
  picked: number
}) {
  return (
    <details className="mt-3">
      <summary className="flex min-h-11 w-fit cursor-pointer items-center font-bold underline underline-offset-4">
        Show all {count(t.rules.length)} rules
      </summary>
      <p className="mt-1 max-w-[42rem] text-base leading-6 text-muted-foreground">
        Sorted by practice. The number after each final result is its place
        there.
      </p>
      <Table className="mt-2">
        <Heads names={["Rule", "Practice", "Final test", "Place"]} />
        <TableBody>
          {order.map((i) => (
            <TableRow key={t.rules[i].name}>
              <TableHead
                scope="row"
                className={cn(first, i === picked && "font-bold")}
              >
                {t.rules[i].name}
                {i === picked && <span className="sr-only">, your pick</span>}
              </TableHead>
              <TableCell className={number}>
                {signedPercent(t.rules[i].development.total_return)}
              </TableCell>
              <TableCell className={number}>
                {signedPercent(t.rules[i].final.total_return)}
              </TableCell>
              <TableCell className={cn(number, "pr-0 sm:pr-0")}>
                {placeIn(t, "final", i)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </details>
  )
}

function Januaries({ t }: { t: Facts }) {
  const { januaries: j } = t
  const [from, to] = [j.picks[0].year, j.picks[j.picks.length - 1].year]
  const rows = [
    { name: "Best so far, every January", total: j.total },
    { name: "The middle rule", total: j.middle },
    { name: "Our own system", total: j.ours },
    {
      name: `Best in hindsight: ${t.rules[j.best.rule].name}`,
      total: j.best.total,
    },
  ]
  return (
    <Part title={januaryTitle(t)}>
      <p className="max-w-[42rem]">
        Perhaps we should not choose once, but every year. So each January we
        took the rule with the best record so far and used it for that year. The
        choice changed {count(changes(t))} times in {count(j.picks.length)}{" "}
        years. It beat the middle rule in {count(j.beat_middle)} of them.
      </p>
      <Table className="mt-4 max-w-3xl">
        <Heads names={["Way of choosing", `Total, ${from} to ${to}`]} />
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.name}>
              <TableHead scope="row" className={first}>
                {row.name}
              </TableHead>
              <TableCell className={cn(number, "pr-0 sm:pr-0")}>
                {signedPercent(row.total)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="mt-4 max-w-[42rem]">
        Nobody could have known the best in hindsight. A good record said little
        about the year after it. On the scale from before, the link was{" "}
        {j.link.toFixed(2).replace("-", "−")}.
      </p>
      <details className="mt-3">
        <summary className="flex min-h-11 w-fit cursor-pointer items-center font-bold underline underline-offset-4">
          Show every January
        </summary>
        <Table className="mt-2">
          <Heads names={["Year and rule picked", "That year", "Middle rule"]} />
          <TableBody>
            {j.picks.map((pick) => (
              <TableRow key={pick.year}>
                <TableHead scope="row" className={first}>
                  {pick.year}
                  <span className="block font-normal text-muted-foreground">
                    {t.rules[pick.rule].name}
                  </span>
                </TableHead>
                <TableCell className={number}>
                  {signedPercent(pick.made)}
                </TableCell>
                <TableCell className={cn(number, "pr-0 sm:pr-0")}>
                  {signedPercent(pick.middle)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </details>
      <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
        We joined the yearly returns of the two tests. Every account starts
        again in {t.years.final[0]}. The cost of changing rules in January is
        not counted, so a real account would have paid a little more.
      </p>
    </Part>
  )
}

function Luck({ t }: { t: Facts }) {
  const { development: before, final: after } = t.luck
  return (
    <Part title={luckTitle(t)}>
      <p className="max-w-[42rem]">
        Try enough rules and one will look good by accident. So we asked how
        good the best of {count(t.outcome.tries)} would look if none had any
        skill. We redrew the history many times, in runs of days, and took the
        average gain out of every rule.
      </p>
      <p className="mt-3 max-w-[42rem]">{luckSentence(t, "development")}</p>
      <p className="mt-3 max-w-[42rem]">{luckSentence(t, "final")}</p>
      <p className="mt-3 max-w-[42rem]">
        For the best one to be hard to explain by luck, that last number should
        be 5 or lower. Costs pull most of the rules down, which makes this test
        careful.
      </p>
      <details className="mt-3">
        <summary className="flex min-h-11 w-fit cursor-pointer items-center font-bold underline underline-offset-4">
          Does the luck test itself work?
        </summary>
        <p className="mt-1 max-w-[42rem]">
          We gave it {count(after.check.trials)} sets of{" "}
          {count(t.outcome.tries)} made-up signals with no skill for each
          period, on the real price moves and before costs. A fair test is
          fooled in about 5% of them. This one was fooled in{" "}
          {percent(before.check.passed)} for practice and{" "}
          {percent(after.check.passed)} for the final test.
        </p>
        <p className="mt-3 max-w-[42rem]">
          Its name is White's reality check. We divided each average by its own
          uncertainty, so that a wild rule and a calm one count alike. Without
          that step, luck does as well in {outOf100(before.p_plain)} histories
          for practice and {outOf100(after.p_plain)} for the final test. The
          test cannot show that a rule has no skill. It only says that luck is
          enough.
        </p>
      </details>
    </Part>
  )
}

function Learned({ t }: { t: Facts }) {
  return (
    <Part title={learnedTitle(t)}>
      <p className="max-w-[42rem]">
        Two of the rules learn. Every January a simple model looks at all
        earlier years, and works out how much weight each of our five factors
        should get. Once a month it buys the three currencies it likes best and
        sells the three it likes least. It never sees a result from after the
        day it learns.
      </p>
      <Table className="mt-4">
        <Heads names={["Rule", "Practice", "Final test", "Link, final"]} />
        <TableBody>
          {learnedRows(t).map(({ name, link, runs }) => (
            <TableRow key={name}>
              <TableHead scope="row" className={first}>
                {name}
              </TableHead>
              <TableCell className={number}>
                {signedPercent(runs.development.total_return)}
              </TableCell>
              <TableCell className={number}>
                {signedPercent(runs.final.total_return)}
              </TableCell>
              <TableCell className={cn(number, "pr-0 sm:pr-0")}>
                {link[1].toFixed(2).replace("-", "−")}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="mt-4 max-w-[42rem]">{learnedAnswer(t)}</p>
      <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
        The link compares the order a rule expected with the order that came, 1
        for the same and 0 for none. Storm's reading is the same for every
        currency, so the rule that learns from readings cannot use it.
      </p>
    </Part>
  )
}

/** Always on the page, because our place looks better than it is. */
function Ours({ t }: { t: Facts }) {
  const { ours, outcome } = t
  return (
    <Part title="Where would our own system come?">
      <p className="max-w-[42rem]">
        Beside these {count(outcome.tries)} rules it would come{" "}
        <strong>{ordinal(ours.place[0])} in practice</strong> and{" "}
        <strong>{ordinal(ours.place[1])} in the final test</strong>. It{" "}
        {madeOrLost(ours.development.total_return)}, then{" "}
        {madeOrLost(ours.final.total_return)}. Its rules were not chosen from
        this list.
      </p>
      <p className="mt-3 max-w-[42rem]">
        That does not prove skill. Practice gave no sign of it, and one good
        place can be luck, as it is for the rules above. Our system also waits
        for two votes, where these rules need one, so the comparison is not
        exact.
      </p>
      <Table className="mt-4 max-w-3xl">
        <Heads names={["Simple choices", "Practice", "Final test"]} />
        <TableBody>
          {t.plain.slice(0, 2).map((row) => (
            <TableRow key={row.name}>
              <TableHead scope="row" className={first}>
                {row.name}
              </TableHead>
              <TableCell className={number}>
                {signedPercent(row.development.total_return)}
              </TableCell>
              <TableCell className={cn(number, "pr-0 sm:pr-0")}>
                {signedPercent(row.final.total_return)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="mt-4 max-w-[42rem] text-base leading-6 text-muted-foreground">
        Both simple choices are outside the search. When there is no room for
        every trade, the engine takes the currencies in a fixed order. We had
        used all these years before, so nothing here can prove that a rule
        works. {t.label}
      </p>
    </Part>
  )
}
