import { percent } from "@/lib/format"
import { cn } from "@/lib/utils"
import { BalanceChart, LineMark } from "./chart"
import type { Desk, Tested } from "./desk"
import { FactsTable } from "./facts-table"
import { Panel } from "./parts"
import type { Settings } from "./settings"
import { resultSentence } from "./words"

export const spanOf = (desk: Desk, period: "development" | "final") => {
  const [first, stop] = desk.pack.periods[period]
  const { dates } = desk.market
  return `${dates[first].slice(0, 4)} to ${dates[stop - 1].slice(0, 4)}`
}

export function Head({ id, name }: { id: "yours" | "ours"; name: string }) {
  return (
    <>
      <span className="mb-1 flex justify-end">
        <LineMark id={id} />
      </span>
      {name}
    </>
  )
}

export function Result({
  desk,
  s,
  name,
  yours,
  ours,
  waiting,
}: {
  desk: Desk
  s: Settings
  name: string
  yours: Tested
  ours: Tested
  /** A setting changed a moment ago, and this is still the system before it. */
  waiting: boolean
}) {
  const years = spanOf(desk, "development")
  const target = desk.pack.rules.target_monthly
  return (
    <Panel id="result" title={`Practice, ${years}`} aside="After costs">
      <div
        aria-busy={waiting}
        className={cn(
          "transition-opacity motion-reduce:transition-none",
          waiting && "opacity-50"
        )}
      >
        <p className="mt-1 line-clamp-2 min-h-11 text-base leading-5.5 text-pen">
          {name}
        </p>
        <div className="mt-2 grid gap-x-8 gap-y-5 xl:grid-cols-[21rem_1fr]">
          <FactsTable
            label={`Results in practice, ${years}`}
            columns={[
              {
                id: "yours",
                head: <Head id="yours" name="Yours" />,
                facts: yours.facts,
                strong: true,
              },
              {
                id: "ours",
                head: <Head id="ours" name="Our system" />,
                facts: ours.facts,
              },
            ]}
          />
          <BalanceChart
            market={desk.market}
            yours={yours.run}
            ours={ours.run}
            name={name}
            years={years}
            retired={yours.facts.retired}
          />
        </div>
        <p role="status" className="mt-4 min-h-11 text-base leading-5.5">
          {resultSentence(s, yours.facts)}
        </p>
      </div>
      <p className="mt-2 text-base leading-5.5 text-muted-foreground">
        The target is {percent(target, 2)} a month. The score is the gain of a
        year divided by its usual swing, also called the Sharpe ratio.
      </p>
    </Panel>
  )
}
