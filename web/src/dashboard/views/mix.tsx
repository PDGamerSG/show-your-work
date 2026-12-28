import { useDeferredValue, useMemo } from "react"
import { PERIOD_NAMES } from "@/components/footer"
import { Await } from "@/components/states"
import { signedPercent } from "@/lib/format"
import type { Period } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { PartsPanel, Picker } from "../mix/controls"
import { Later } from "../later"
import { loadMix, PERIODS, type Mix, type Numbers } from "../mix/data"
import {
  mixed,
  nameOf,
  numbers,
  readChoice,
  splitOf,
  lookOf,
  type Choice,
  type Reset,
} from "../mix/engine"
import { Findings } from "../mix/findings"
import { Links } from "../mix/links"
import { PeriodPanel, sharedTicks, type Run } from "../mix/result"
import { Notes, Systems } from "../mix/systems"
import { FinalClosed, FinalNote } from "../mix/final-years"
import { useParts } from "../mix/use-parts"
import { WaysTable } from "../mix/ways-table"
import { fell, summaryLine } from "../mix/words"
import type { ViewProps } from "../views"

export default function View({ params, setParams }: ViewProps) {
  const data = useData("lab/mix", loadMix)
  return (
    <Await from={data} what="the mixes" height={[2400, 1400]}>
      {(mix) => <Tool mix={mix} params={params} setParams={setParams} />}
    </Await>
  )
}

function Tool({
  mix,
  params,
  setParams,
}: { mix: Mix } & Pick<ViewProps, "params" | "setParams">) {
  const saved = readChoice(mix, params)
  const { choice, change, set } = useParts(mix, saved, setParams)
  const runs = useRuns(mix, choice)
  // The charts may lag behind a moving slider. The numbers may not.
  const drawn = useDeferredValue(runs)
  const ticks = useMemo(
    () => sharedTicks(Object.values(drawn).filter((r) => r !== null)),
    [drawn]
  )
  const pick = (p: Period) => runs[p]?.[0].numbers
  const look = lookOf(choice)
  const Final =
    look === "fixed" ? null : look === "closed" ? FinalClosed : FinalNote
  return (
    <>
      {/* On a phone: pick, results, parts, every way. On a wide screen the parts stay on the left. */}
      <div className="panel grid grid-cols-[minmax(0,1fr)] overflow-clip split:grid-cols-[23rem_minmax(0,1fr)] split:grid-rows-[auto_1fr_auto]">
        <div className="split:border-r">
          <Picker mix={mix} choice={choice} set={set} />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-2 split:row-span-2 max-split:border-t">
          {PERIODS.map((p, i) => (
            <div key={p} className={i ? "max-md:border-t md:border-l" : ""}>
              <PeriodPanel
                period={p}
                dates={mix.periods[p].dates}
                runs={runs[p]}
                drawn={drawn[p]}
                ticks={ticks}
              >
                {p === "final" && Final && (
                  <Final mix={mix} choice={choice} set={set} />
                )}
              </PeriodPanel>
            </div>
          ))}
        </div>
        <div className="border-t split:row-span-2 split:border-r">
          <PartsPanel mix={mix} choice={choice} change={change} set={set}>
            <p className="sticky top-(--bar) z-10 -mx-4 grid grid-cols-2 gap-3 border-y border-border bg-raised px-4 py-1.5 text-sm leading-4.5 split:hidden">
              {PERIODS.map((p) => (
                <span key={p}>
                  <span className="block text-muted-foreground">
                    {PERIOD_NAMES[p]}
                    {p === "final" && look === "changed" && ", after looking"}
                  </span>
                  {short(pick(p))}
                </span>
              ))}
            </p>
          </PartsPanel>
        </div>
        <div className="border-t">
          <WaysTable
            mix={mix}
            choice={choice}
            yearly={params.get("fit") === "yearly"}
            set={set}
          />
        </div>
      </div>
      <p role="status" className="sr-only">
        {summaryLine(nameOf(saved), {
          development: pick("development"),
          final: pick("final"),
        })}
      </p>
      <Later what="the findings" className="mt-6 h-svh">
        <div className="panel mt-6">
          <Findings mix={mix} />
        </div>
        <div className="panel mt-6">
          <Links mix={mix} params={params} set={setParams} />
        </div>
        <div className="panel mt-6">
          <Systems mix={mix} />
          <div className="border-t">
            <Notes mix={mix} />
          </div>
        </div>
      </Later>
    </>
  )
}

const short = (n: Numbers | undefined) =>
  n ? `${signedPercent(n.total)}, fall ${fell(n.fall)}` : "Lock to see"

type Runs = { development: Run[]; final: Run[] | null }

/** The visitor's pick, our system alone and equal parts, in both periods. */
function useRuns(mix: Mix, choice: Choice): Runs {
  const closed = lookOf(choice) === "closed"
  const split = splitOf(choice)
  const { reset } = choice
  const name = nameOf(choice)
  const key = JSON.stringify(split)
  const others = useMemo(
    () => runsOf(mix, (id) => mix.ways.find((w) => w.id === id)!.parts, reset),
    [mix, reset]
  )
  return useMemo(() => {
    const run = (p: Period): Run[] => {
      const balance = mixed(mix.periods[p], split, reset)
      return [
        {
          id: "pick",
          name,
          balance,
          numbers: numbers(mix.periods[p], balance),
        },
        ...others[p],
      ]
    }
    return {
      development: run("development"),
      final: closed ? null : run("final"),
    }
    // `key` stands for `split`, which is a new list each time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mix, key, reset, name, others, closed])
}

function runsOf(
  mix: Mix,
  partsOf: (id: string) => number[],
  reset: Reset
): Record<Period, Run[]> {
  const runs = (p: Period): Run[] =>
    (
      [
        ["ours", "Our system alone"],
        ["equal", "Equal parts"],
      ] as const
    ).map(([id, name]) => {
      const balance = mixed(mix.periods[p], partsOf(id), reset)
      return { id, name, balance, numbers: numbers(mix.periods[p], balance) }
    })
  return { development: runs("development"), final: runs("final") }
}
