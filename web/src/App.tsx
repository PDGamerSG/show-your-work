import { useState } from "react"
import { MotionConfig } from "motion/react"
import { Classrooms } from "@/components/classrooms"
import { OneDay } from "@/components/day"
import { Dollar } from "@/components/dollar"
import { Drills } from "@/components/drills"
import { Factors } from "@/components/factors"
import { Footer, PERIOD_NAMES } from "@/components/footer"
import { Lineup } from "@/components/lineup"
import { Money } from "@/components/money"
import { Results } from "@/components/results"
import { Failed, Nothing } from "@/components/states"
import { OneTrade } from "@/components/story"
import { Skeleton } from "@/components/ui/skeleton"
import { load } from "@/lib/data"
import type { Index, Period } from "@/lib/types"
import { useData } from "@/lib/use-data"

const LINKS = [
  ["day", "One day"],
  ["trade", "One trade"],
  ["results", "Results"],
  ["money", "Money"],
  ["factors", "Factors"],
  ["drills", "Drills"],
  ["classrooms", "Classrooms"],
]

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
  const [period, setPeriod] = useState<Period | undefined>(() =>
    index.periods.includes(index.default) ? index.default : index.periods[0]
  )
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
  return (
    <>
      <header className="grid gap-x-14 pt-6 lg:grid-cols-[10.5rem_minmax(0,1fr)]">
        <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 lg:col-start-2">
          <h1 className="text-xl">Show Your Work</h1>
          <nav aria-label="Sections">
            <ul className="flex flex-wrap gap-x-3 text-base sm:gap-x-5">
              {LINKS.map(([id, name]) => (
                <li key={id}>
                  <a href={`#${id}`} className="inline-block py-1">
                    {name}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <p className="w-full text-base leading-6 text-muted-foreground">
            Five factors vote on nine currencies. Showing the{" "}
            {(PERIOD_NAMES[period] ?? period).toLowerCase()} years.
          </p>
        </div>
      </header>
      <main>
        <Lineup period={period} />
        <OneDay period={period} onFollow={setFollowed} />
        <OneTrade period={period} followed={followed} onFollow={setFollowed} />
        <Results
          period={period}
          other={index.periods.find((p) => p !== period)}
          onPeriod={setPeriod}
        />
        <Money period={period} />
        <Dollar period={period} />
        <Factors period={period} />
        <Drills />
        <Classrooms />
      </main>
      <Footer index={index} period={period} onPeriod={setPeriod} />
    </>
  )
}
