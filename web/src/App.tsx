import { Activity, useState, type ReactNode } from "react"
import { MotionConfig } from "motion/react"
import { Calls } from "@/components/calls"
import { Classrooms } from "@/components/classrooms"
import { Contents, NextChapter } from "@/components/contents"
import { OneDay } from "@/components/day"
import { Dollar } from "@/components/dollar"
import { Drills } from "@/components/drills"
import { Factors } from "@/components/factors"
import { FireDrill } from "@/components/fire-drill"
import { Footer, PERIOD_NAMES } from "@/components/footer"
import { FrontDoor } from "@/components/front-door"
import { Risk } from "@/components/limits"
import { LeavingOut } from "@/components/leaving-out"
import { Lineup } from "@/components/lineup"
import { Money } from "@/components/money"
import { Peeking } from "@/components/peeking"
import { Results } from "@/components/results"
import { Failed, Nothing } from "@/components/states"
import { OneTrade } from "@/components/story"
import { Team } from "@/components/team"
import { Tour } from "@/components/tour"
import { Tuning } from "@/components/tuning"
import { Skeleton } from "@/components/ui/skeleton"
import { Waiting } from "@/components/waiting"
import { YourOwnTrade } from "@/components/your-trade"
import { useChapter } from "@/lib/chapters"
import { load } from "@/lib/data"
import { useDayLink } from "@/lib/use-day-link"
import type { Index } from "@/lib/types"
import { useData } from "@/lib/use-data"

export default function App() {
  const index = useData("index", load.index)
  return (
    <MotionConfig reducedMotion="user">
      <a
        href="#lineup"
        className="sr-only z-20 bg-foreground px-4 py-2 text-background focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to the first exercise
      </a>
      {index.status === "ready" && index.data.sample && (
        <aside
          aria-label="Sample data"
          className="sticky top-0 z-10 bg-foreground px-4 py-1.5 text-center text-base leading-6 text-background"
        >
          <strong>Sample data.</strong> These numbers are made up to build the
          page. They are not results.
        </aside>
      )}
      <div className="squared min-h-dvh">
        <div className="sheet mx-auto max-w-[74rem] pr-4 pl-7 sm:pr-8 sm:pl-12 lg:px-10">
          {index.status === "loading" && (
            <div role="status" className="py-20">
              <span className="sr-only">Loading</span>
              <Skeleton className="h-96 w-full" />
            </div>
          )}
          {index.status === "error" && (
            <main className="py-20">
              <h1 className="mb-6 text-4xl">Show Your Work</h1>
              <Failed error={index.error} retry={index.retry} />
            </main>
          )}
          {index.status === "ready" && <Book index={index.data} />}
        </div>
      </div>
    </MotionConfig>
  )
}

function Book({ index }: { index: Index }) {
  const { period, setPeriod, choice, choose } = useDayLink(index)
  const { open, step, visit, closeTour } = useChapter()
  const [followed, setFollowed] = useState<string | null>(null)
  if (!period) {
    return (
      <main className="py-20">
        <h1 className="mb-6 text-4xl">Show Your Work</h1>
        <Nothing title="No results yet">
          Run "showwork web" to write the data this page reads.
        </Nothing>
      </main>
    )
  }
  const other = index.periods.find((p) => p !== period)
  const chapters: Record<string, ReactNode> = {
    decisions: (
      <>
        <Lineup period={period} />
        <OneDay
          period={period}
          choice={choice}
          choose={choose}
          onFollow={setFollowed}
        />
        <OneTrade period={period} followed={followed} onFollow={setFollowed} />
        <YourOwnTrade period={period} />
        <Calls period={period} />
      </>
    ),
    result: (
      <>
        <Results period={period} other={other} onPeriod={setPeriod} />
        <Tuning />
        <LeavingOut period={period} />
        <Money period={period} />
      </>
    ),
    risks: (
      <>
        <Dollar period={period} />
        <Risk period={period} />
        <FireDrill period={period} />
        <Drills />
        <Waiting period={period} />
      </>
    ),
    five: (
      <>
        <Factors period={period} />
        <Team />
      </>
    ),
    checks: (
      <>
        <Peeking />
        <Classrooms />
      </>
    ),
  }
  return (
    <>
      <header
        id={open.id}
        className="grid gap-x-14 pt-6 lg:grid-cols-[10.5rem_minmax(0,1fr)]"
      >
        <div className="lg:col-start-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6">
            <h1 className="text-xl">Show Your Work</h1>
            <p className="text-base leading-6 text-muted-foreground">
              Showing: {PERIOD_NAMES[period]}.{" "}
              {other && (
                <button
                  type="button"
                  className="min-h-6 cursor-pointer text-foreground underline underline-offset-4"
                  onClick={() => setPeriod(other)}
                >
                  Show {PERIOD_NAMES[other].toLowerCase()} instead
                </button>
              )}
            </p>
          </div>
          <Contents open={open} />
          {open.id === "decisions" && (
            <FrontDoor periods={index.periods} onTour={() => visit(0)} />
          )}
        </div>
      </header>
      <main>
        {Object.entries(chapters).map(([id, sections]) => (
          // A closed chapter keeps its answers, and reads no data until it is opened.
          <Activity key={id} mode={id === open.id ? "visible" : "hidden"}>
            {sections}
          </Activity>
        ))}
        <NextChapter after={open} />
      </main>
      <Footer index={index} period={period} onPeriod={setPeriod} />
      {step >= 0 && <Tour step={step} visit={visit} close={closeTour} />}
    </>
  )
}
