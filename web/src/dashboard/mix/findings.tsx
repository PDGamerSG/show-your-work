import { memo } from "react"
import { Area, AreaChart, ReferenceLine, XAxis, YAxis } from "recharts"
import { PERIOD_NAMES } from "@/components/footer"
import { ChartContainer } from "@/components/ui/chart"
import { count, signedPercent } from "@/lib/format"
import type { Period } from "@/lib/types"
import { PERIODS, type Mix } from "./data"
import { bins, type Bin } from "./engine"
import { fallFinding, returnFinding, splitFinding, type Finding } from "./words"

export const Findings = memo(function Findings({ mix }: { mix: Mix }) {
  return (
    <>
      <div className="grid md:grid-cols-2">
        <Words {...fallFinding(mix)} />
        <div className="border-border max-md:border-t md:border-l">
          <Words {...returnFinding(mix)} />
        </div>
      </div>
      <div className="grid border-t border-border split:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Words {...splitFinding(mix)} />
        <RandomSplits mix={mix} />
      </div>
    </>
  )
})

function Words({ title, text }: Finding) {
  return (
    <section className="p-4">
      <h2 className="text-lg leading-6">{title}</h2>
      {text.map((sentence) => (
        <p key={sentence} className="mt-2 max-w-[42rem] text-base leading-6">
          {sentence}
        </p>
      ))}
    </section>
  )
}

const WIDTH = 0.005

/** Corners of the bars: a step at each left edge, and back to zero at both ends. */
const corners = (all: Bin[]) => [
  { x: all[0].from, count: 0 },
  ...all.map((b) => ({ x: b.from, count: b.count })),
  { x: all[all.length - 1].from + WIDTH, count: 0 },
]

function RandomSplits({ mix }: { mix: Mix }) {
  const total = (id: string, p: Period) =>
    mix.ways.find((w) => w.id === id)!.results[p].total
  const counted = PERIODS.map((p) => bins(mix.random[p].totals, WIDTH))
  const marks = PERIODS.flatMap((p) => [total("fitted", p), total("equal", p)])
  const edges = counted.flat().map((b) => b.from)
  const low = Math.min(...edges, ...marks) - WIDTH
  const high = Math.max(...edges, ...marks) + 2 * WIDTH
  const most = Math.max(...counted.flat().map((b) => b.count))
  return (
    <section
      aria-labelledby="random"
      className="min-w-0 border-border p-4 split:border-l max-split:border-t"
    >
      <h3 id="random" className="text-base leading-6">
        What {count(mix.random.count)} random splits returned
      </h3>
      <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-base leading-6 text-muted-foreground">
        <Mark path="M10 0V14" stroke="var(--foreground)" strokeWidth={3}>
          Best split in practice
        </Mark>
        <Mark
          path="M10 0V14"
          stroke="var(--series)"
          strokeWidth={2}
          strokeDasharray="4 3"
        >
          Equal parts
        </Mark>
        <Mark path="M4 14V4H16V14Z" fill="var(--pencil)">
          Random splits
        </Mark>
      </ul>
      {PERIODS.map((p, i) => (
        <div key={p} className="mt-3">
          <p className="text-base leading-6">
            {PERIOD_NAMES[p]}:{" "}
            <span className="text-muted-foreground">
              best split {signedPercent(total("fitted", p))}, middle of the
              random splits {signedPercent(mix.random[p].middle_total)}
            </span>
          </p>
          <ChartContainer
            config={{}}
            role="img"
            aria-label={`${PERIOD_NAMES[p]}: how many random splits had each return. The best split in practice returned ${signedPercent(total("fitted", p))} and beat ${count(mix.random[p].beats_total)} of ${count(mix.random.count)}.`}
            className="aspect-auto h-32 w-full text-sm"
          >
            <AreaChart
              data={corners(counted[i])}
              margin={{ top: 4, right: 8, bottom: 0, left: 8 }}
              accessibilityLayer={false}
            >
              <XAxis
                interval={0}
                dataKey="x"
                type="number"
                domain={[low, high]}
                ticks={wholeTicks(low, high)}
                tickFormatter={(v: number) => signedPercent(v, 0)}
                tickLine={false}
                axisLine={{ stroke: "var(--rule)" }}
              />
              <YAxis interval={0} hide domain={[0, most]} />
              <Area
                dataKey="count"
                type="stepAfter"
                fill="var(--pencil)"
                fillOpacity={0.7}
                stroke="var(--noview)"
                strokeWidth={1}
                activeDot={false}
                isAnimationActive={false}
              />
              <ReferenceLine
                x={total("equal", p)}
                stroke="var(--series)"
                strokeWidth={2}
                strokeDasharray="4 3"
              />
              <ReferenceLine
                x={total("fitted", p)}
                stroke="var(--foreground)"
                strokeWidth={3}
              />
            </AreaChart>
          </ChartContainer>
        </div>
      ))}
    </section>
  )
}

function wholeTicks(low: number, high: number, step = 0.05): number[] {
  const first = Math.ceil(low / step)
  const count = Math.floor(high / step) - first + 1
  return Array.from({ length: count }, (_, i) =>
    Number(((first + i) * step).toFixed(4))
  )
}

function Mark({
  path,
  children,
  ...line
}: { path: string; children: string } & React.SVGProps<SVGPathElement>) {
  return (
    <li className="flex items-center gap-2">
      <svg
        viewBox="0 0 20 14"
        aria-hidden="true"
        fill="none"
        className="h-3.5 w-5 shrink-0"
      >
        <path d={path} {...line} />
      </svg>
      {children}
    </li>
  )
}
