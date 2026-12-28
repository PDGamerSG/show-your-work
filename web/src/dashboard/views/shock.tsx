import { useDeferredValue, useMemo } from "react"
import { Await } from "@/components/states"
import { useData } from "@/lib/use-data"
import { hrefOf, sectionHref } from "../route"
import { Blotter } from "../shock/blotter"
import { loadShock, type ShockFile } from "../shock/data"
import { DayBar } from "../shock/day-bar"
import { EveryDay } from "../shock/every-day"
import { Outcome, StopNote } from "../shock/outcome"
import { RealMoves } from "../shock/real-moves"
import { LossLimits, NextOrders } from "../shock/rules-panel"
import {
  movesFor,
  readSettings,
  setDollar,
  setShock,
  useLive,
} from "../shock/settings"
import { after, everyDay, unpack } from "../shock/sums"
import { TurnedRound } from "../shock/turned-round"
import type { ViewProps } from "../views"

export default function View(props: ViewProps) {
  const { period } = props
  const file = useData(`lab/shock/${period}`, () => loadShock(period))
  return (
    <Await from={file} what="the positions" height={[2600, 1500]}>
      {(data) => <Tester {...props} file={data} />}
    </Await>
  )
}

const cell = "px-4 py-5 sm:px-5"

function Tester({
  file,
  period,
  params,
  setParams,
}: ViewProps & { file: ShockFile }) {
  const days = useMemo(() => unpack(file, period), [file, period])
  const { live, drag, commit } = useLive({ params, setParams })
  const settings = useMemo(
    () => readSettings(live, file, period, days),
    [live, file, period, days]
  )
  const moves = useMemo(() => movesFor(settings, file), [settings, file])
  const day = days[settings.day]
  const now = useMemo(() => moves(day.weight), [moves, day])
  const steps = useMemo(
    () =>
      after(
        day,
        moves,
        settings.again ? moves : (value) => value.map(() => 0),
        file.limits
      ),
    [day, moves, settings.again, file]
  )
  // The sliders answer first. The chart of every day may follow a moment later.
  const later = useDeferredValue(moves)
  const costs = useMemo(
    () => everyDay(days, (each) => later(each.weight)),
    [days, later]
  )
  const dayAt = (at: number) => ({ day: days[at].date })

  return (
    <>
      <div className="panel">
        <DayBar
          file={file.periods[period]}
          days={days}
          at={settings.day}
          go={(at) => commit(dayAt(at))}
        />
        <Outcome
          day={day}
          steps={steps}
          again={settings.again}
          setAgain={(again) => commit({ next: again ? null : "none" })}
        />
        <StopNote className="px-4 py-3 sm:px-5 roomy:hidden" />
        <div className="border-t border-border roomy:grid roomy:grid-cols-[21rem_minmax(0,1fr)]">
          <div
            className={`${cell} border-border roomy:border-r max-roomy:border-b`}
          >
            <RealMoves
              file={file}
              settings={settings}
              choose={(id) => commit(setShock(file, id))}
            />
          </div>
          <div className={cell}>
            <Blotter
              file={file}
              settings={settings}
              day={day}
              moves={now}
              step={steps[0]}
              drag={drag}
              commit={commit}
            />
          </div>
        </div>
        <div className="divide-border border-t border-border split:grid split:grid-cols-3 split:divide-x max-split:divide-y">
          <div className={cell}>
            <LossLimits file={file} steps={steps} />
          </div>
          <div className={cell}>
            <NextOrders file={file} steps={steps} />
          </div>
          <div className={cell}>
            <TurnedRound
              file={file}
              day={day}
              tryMove={(percent) => commit(setDollar(file, percent))}
            />
          </div>
        </div>
        <div className={`border-t border-border ${cell}`}>
          <EveryDay
            days={days}
            costs={costs}
            at={settings.day}
            limit={file.limits.daily}
            go={(at) => commit(dayAt(at))}
            drag={(at) => drag(dayAt(at))}
          />
        </div>
      </div>
      <section
        aria-labelledby="left-out"
        className="mt-6 max-w-[46rem] text-base leading-6"
      >
        <h2 id="left-out" className="text-lg leading-6">
          What this leaves out
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
          <li>
            Moves larger than any on file. The past does not set a limit on the
            next one.
          </li>
          <li>
            Trading costs and interest. In a panic the price you get can also be
            worse than the fixing.
          </li>
          <li>
            Many bad days in a row. This page stops after two, and votes and new
            positions change after that.
          </li>
        </ul>
        <p className="mt-3 text-muted-foreground">
          We built this after the final result. The Risk page puts{" "}
          <a href={sectionHref("risk")}>five fixed crashes</a> against every
          other day. To see why these positions were open, look at{" "}
          <a href={hrefOf("overview", period, { day: day.date })}>
            this day in the overview
          </a>
          .
        </p>
      </section>
    </>
  )
}
