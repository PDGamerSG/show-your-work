import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"
import { Key } from "@/components/marks"
import { Section } from "@/components/section"
import { Await } from "@/components/states"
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
import { count, percent } from "@/lib/format"
import { noticingSentences, noticingTitle } from "@/lib/noticing"
import type { Noticing as Facts } from "@/lib/types"
import { useData } from "@/lib/use-data"

interface Both {
  practice: Facts
  final: Facts
}

const loadBoth = async (): Promise<Both> => {
  const [practice, final] = await Promise.all([
    load.noticing("development"),
    load.noticing("final"),
  ])
  return { practice, final }
}

export function Noticing() {
  const data = useData("noticing", loadBoth)
  const final = data.status === "ready" ? data.data.final : null
  return (
    <Section
      id="noticing"
      lines={[3, 2]}
      title={
        final ? noticingTitle(final) : "How good before a test would notice?"
      }
      intro={
        <p>
          "We can't tell" can mean that there is nothing to find, or that the
          test is too short to find it. So we took our own daily ups and downs,
          removed their average, and added a yearly profit that we picked. Then
          we redrew the whole period and asked our own test again.
        </p>
      }
      notes={
        final
          ? [
              ["Redrawn periods", count(final.periods)],
              ["Looked at after the result", "Yes"],
            ]
          : []
      }
    >
      <Await from={data} what="the test of the test" height={[1010, 860]}>
        {(both) => <Found {...both} />}
      </Await>
    </Section>
  )
}

const LINES = {
  final: { stroke: "var(--foreground)", strokeWidth: 3 },
  practice: {
    stroke: "var(--noview)",
    strokeWidth: 2,
    strokeDasharray: "7 4",
  },
} as const

const TARGET = {
  stroke: "var(--against)",
  strokeWidth: 2,
  strokeDasharray: "2 4",
}

const axis = {
  tickLine: false,
  axisLine: { stroke: "var(--noview)" },
  tickMargin: 8,
}

/** Whole and half percents: "2%", "2.5%". */
const edgeName = (x: number) => percent(x, 1).replace(".0%", "%")

function Found({ practice, final }: Both) {
  const [target, small] = noticingSentences(final)
  const rows = final.rows.map((row, i) => ({
    edge: row.edge,
    final: row.noticed,
    practice: practice.rows[i]?.noticed,
  }))
  const whole = rows.filter((row) => Number.isInteger(+(row.edge * 100).toFixed(6)))
  return (
    <div className="max-w-4xl">
      <p className="max-w-[42rem]">
        <strong>{target}</strong> {small}
      </p>
      <figure className="mt-5">
        <figcaption className="text-base">
          How often the test says "above zero", for each real yearly profit
        </figcaption>
        <ChartContainer
          config={{}}
          role="group"
          aria-label={`Line chart. ${target} ${small}`}
          className="mt-2 aspect-auto h-64 w-full text-sm sm:h-80"
        >
          <LineChart
            data={rows}
            margin={{ top: 8, right: 16, bottom: 4, left: 0 }}
          >
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis
              dataKey="edge"
              type="number"
              domain={[0, "dataMax"]}
              ticks={whole.map((row) => row.edge)}
              tickFormatter={edgeName}
              {...axis}
            />
            <YAxis
              domain={[0, 1]}
              ticks={[0, 0.2, 0.4, 0.6, 0.8, 1]}
              width={52}
              tickFormatter={(v: number) => percent(v, 0)}
              {...axis}
              axisLine={false}
            />
            <ReferenceLine x={final.target.edge} {...TARGET} />
            {(["practice", "final"] as const).map((id) => (
              <Line
                key={id}
                dataKey={id}
                type="linear"
                dot={false}
                activeDot={false}
                isAnimationActive={false}
                {...LINES[id]}
              />
            ))}
          </LineChart>
        </ChartContainer>
        <ul className="mt-2 flex min-h-6 flex-wrap gap-x-6 gap-y-1 text-base leading-6">
          <Key mark={<path d="M0 12H24" {...LINES.final} />}>
            Final test, {final.years} years
          </Key>
          <Key mark={<path d="M0 12H24" {...LINES.practice} />}>
            Practice, {practice.years} years
          </Key>
          <Key mark={<path d="M0 12H24" {...TARGET} />}>Our target</Key>
        </ul>
      </figure>
      <Table className="mt-6 max-w-2xl table-fixed">
        <caption className="sr-only">
          How often each real yearly profit is noticed
        </caption>
        <TableHeader>
          <TableRow className="border-foreground/40">
            <TableHead className="pl-0 whitespace-normal">
              Real profit a year
            </TableHead>
            <TableHead className="px-0 text-right">Practice</TableHead>
            <TableHead className="px-0 text-right">Final test</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {whole.map((row) => (
            <TableRow key={row.edge}>
              <TableHead scope="row" className="h-auto py-2 pl-0 font-mono">
                {edgeName(row.edge)}
              </TableHead>
              <TableCell className="px-0 py-2 text-right font-mono">
                {percent(row.practice)}
              </TableCell>
              <TableCell className="px-0 py-2 text-right font-mono">
                {percent(row.final)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="mt-4 max-w-[42rem] text-base leading-6 text-muted-foreground">
        This does not say how good our system is. We picked the profits, because
        a test judged by its own result only repeats that result. It assumes a
        steady profit, with daily ups and downs like ours. {final.label}
      </p>
    </div>
  )
}
