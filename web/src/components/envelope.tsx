import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"
import { Fold } from "@/components/fold"
import { Part } from "@/components/section"
import { Await } from "@/components/states"
import { ChartContainer } from "@/components/ui/chart"
import { load } from "@/lib/data"
import { percent, signedPercent } from "@/lib/format"
import { niceTicks } from "@/lib/results"
import type { Envelope as EnvelopeData, Period, Summary } from "@/lib/types"
import { useData } from "@/lib/use-data"

const HEADINGS = [
  ["made_money", "“It made money”"],
  ["cannot_tell", "“We can't tell”"],
  ["target_ruled_out", "“The target is ruled out”"],
] as const

/** What we promised the final test would mean, written before it ran. */
export function Envelope({
  period,
  summary,
}: {
  period: Period
  summary: Summary | null
}) {
  const data = useData(`envelope/${period}`, () => load.envelope(period))
  return (
    <Part title="What we said the result would mean">
      <Await from={data} what="the promises" height={420}>
        {(envelope) => (
          <>
            {envelope.system && summary?.reading?.length ? (
              <p className="max-w-[42rem] text-xl font-bold">
                {summary.reading.join(" ")}
              </p>
            ) : (
              <p className="max-w-[42rem]">
                These years are practice. Before opening the later years, we
                wrote down what each result would mean.
              </p>
            )}
            <Fans envelope={envelope} />
            <Misreadings envelope={envelope} />
          </>
        )}
      </Await>
    </Part>
  )
}

function Fans({ envelope }: { envelope: EnvelopeData }) {
  const { fans, system } = envelope
  const rows = fans.years.map((year, i) => ({
    year,
    noSkill: [fans.no_skill.low[i], fans.no_skill.high[i]],
    onTarget: [fans.on_target.low[i], fans.on_target.high[i]],
    system: system?.[i] ?? null,
  }))
  const end = fans.years.length - 1
  const ticks = niceTicks([
    fans.no_skill.low[end],
    fans.on_target.high[end],
    ...(system ?? []),
  ])
  const last = fans.years[end]
  return (
    <>
      <ChartContainer
        config={{}}
        role="img"
        aria-label={`After ${last.toFixed(0)} years, a system with no skill would usually end between ${signedPercent(fans.no_skill.low[end])} and ${signedPercent(fans.no_skill.high[end])}. One on target would usually end between ${signedPercent(fans.on_target.low[end])} and ${signedPercent(fans.on_target.high[end])}.${system ? ` This system ended at ${signedPercent(system[end])}.` : ""}`}
        className="mt-4 aspect-auto h-72 w-full text-sm sm:h-80"
      >
        <ComposedChart
          data={rows}
          margin={{ top: 8, right: 8, bottom: 20, left: 0 }}
        >
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis
            dataKey="year"
            type="number"
            domain={[0, last]}
            ticks={[0, 2, 4, 6, 8, 10].filter((t) => t <= last)}
            tickLine={false}
            axisLine={{ stroke: "var(--noview)" }}
            tickMargin={8}
            label={{
              value: "Years since the final test began",
              position: "insideBottom",
              offset: -14,
              fill: "var(--foreground)",
            }}
          />
          <YAxis
            domain={[ticks[0], ticks[ticks.length - 1]]}
            ticks={ticks}
            width={56}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v: number) => percent(v, 0)}
          />
          <Area
            dataKey="onTarget"
            stroke="var(--series)"
            strokeWidth={1.5}
            fill="var(--series)"
            fillOpacity={0.14}
            isAnimationActive={false}
          />
          <Area
            dataKey="noSkill"
            stroke="var(--noview)"
            strokeWidth={1.5}
            strokeDasharray="6 4"
            fill="var(--noview)"
            fillOpacity={0.18}
            isAnimationActive={false}
          />
          <ReferenceLine y={0} stroke="var(--noview)" />
          {system && (
            <Line
              dataKey="system"
              stroke="var(--foreground)"
              strokeWidth={3}
              dot={false}
              isAnimationActive={false}
            />
          )}
        </ComposedChart>
      </ChartContainer>
      <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-base">
        <li className="flex items-center gap-2">
          <span className="h-4 w-7 border border-series bg-series/15" />
          On target
        </li>
        <li className="flex items-center gap-2">
          <span className="h-4 w-7 border border-dashed border-noview bg-noview/20" />
          No skill
        </li>
        {system && (
          <li className="flex items-center gap-2">
            <span className="h-[3px] w-7 bg-foreground" />
            This system
          </li>
        )}
      </ul>
      <p className="mt-2 max-w-[42rem] text-base leading-6 text-muted-foreground">
        Each band holds 95 of 100 made-up futures. Profits are added up, not
        compounded. We read the last day only. Along the way, even a system with
        no skill often strays outside its band.
      </p>
    </>
  )
}

function Misreadings({ envelope }: { envelope: EnvelopeData }) {
  return (
    <div className="mt-6 max-w-3xl">
      <h4 className="text-lg font-bold">
        How often each sentence would appear
      </h4>
      <Fold title="Show the table">
        <table className="mt-2 w-full text-base">
          <thead>
            <tr className="border-b border-foreground/40 text-left align-bottom">
              <th scope="col" className="py-2 pr-3">
                If it really has
              </th>
              {HEADINGS.map(([key, text]) => (
                <th key={key} scope="col" className="px-2 py-2 text-right">
                  {text}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {envelope.misreadings.map((row) => (
              <tr key={row.world} className="border-b border-border">
                <th scope="row" className="py-2 pr-3 text-left font-normal">
                  {row.world}
                </th>
                {HEADINGS.map(([key]) => (
                  <td key={key} className="px-2 py-2 text-right font-mono">
                    {percent(row[key], 0)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Fold>
    </div>
  )
}
