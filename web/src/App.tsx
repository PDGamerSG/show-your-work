import { Activity, useState, type ReactNode } from "react"
import { MotionConfig } from "motion/react"
import { Calls } from "@/components/calls"
import { Classrooms } from "@/components/classrooms"
import { Contents, NextChapter, TopBar } from "@/components/contents"
import { OneDay } from "@/components/day"
import { Dollar } from "@/components/dollar"
import { Drills } from "@/components/drills"
import { Factors } from "@/components/factors"
import { FireDrill } from "@/components/fire-drill"
import { Footer, PERIOD_NAMES } from "@/components/footer"
import { FrontDoor } from "@/components/front-door"
import { Home } from "@/components/home/home"
import { Risk } from "@/components/limits"
import { LeavingOut } from "@/components/leaving-out"
import { Textbook } from "@/components/lab-textbook"
import { Selling } from "@/components/lab-selling"
import { Calendar } from "@/components/lab-calendar"
import { Desk } from "@/components/lab-desk"
import { News } from "@/components/lab-news"
import { Ready } from "@/components/lab-ready"
import { Lineup } from "@/components/lineup"
import { Money } from "@/components/money"
import { FakesBeaten } from "@/components/overview"
import { OrderBook } from "@/components/order-book"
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
import { HOME, useChapter } from "@/lib/chapters"
import { load } from "@/lib/data"
import { Foldable } from "@/lib/foldable"
import { useDayLink } from "@/lib/use-day-link"
import type { Index } from "@/lib/types"
import { useData } from "@/lib/use-data"

export default function App() {
  const index = useData("index", load.index)
  return (
    <MotionConfig reducedMotion="user">
      <a
        href="#lineup"
        className="sr-only z-40 rounded-lg bg-foreground px-4 py-2 text-background focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to the first exercise
      </a>
      {index.status === "ready" && index.data.sample && (
        <aside
          aria-label="Sample data"
          className="fixed inset-x-0 bottom-0 z-30 bg-foreground px-4 py-1.5 text-center text-base leading-6 text-background"
        >
          <strong>Sample data.</strong> These numbers are made up to build the
          page. They are not results.
        </aside>
      )}
      {index.status === "loading" && (
        <div role="status" className="shell py-20">
          <span className="sr-only">Loading</span>
          <Skeleton className="h-96 w-full" />
        </div>
      )}
      {index.status === "error" && (
        <main className="shell py-20">
          <h1 className="mb-6 text-4xl">TradeMaster</h1>
          <Failed error={index.error} retry={index.retry} />
        </main>
      )}
      {index.status === "ready" && <Book index={index.data} />}
    </MotionConfig>
  )
}

function Book({ index }: { index: Index }) {
  const { period, setPeriod, choice, choose } = useDayLink(index)
  const { open, step, visit, closeTour } = useChapter()
  const [followed, setFollowed] = useState<string | null>(null)
  if (!period) {
    return (
      <main className="shell py-20">
        <h1 className="mb-6 text-4xl">TradeMaster</h1>
        <Nothing title="No results yet">
          Run "showwork web" to write the data this page reads.
        </Nothing>
      </main>
    )
  }
  const other = index.periods.find((p) => p !== period)
  const chapters: Record<string, ReactNode> = {
    [HOME.id]: <Home period={period} />,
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
        <Foldable>
          <Drills />
          <Waiting period={period} />
        </Foldable>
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
        <Foldable>
          <Classrooms />
        </Foldable>
      </>
    ),
    lab: (
      <>
        <Textbook />
        <Selling />
        <Calendar />
        <Desk />
        <News />
        <Ready />
      </>
    ),
    book: <OrderBook period={period} />,
  }
  return (
    <>
      <TopBar open={open}>
        <a
          href="dashboard/"
          className="mr-4 text-foreground max-sm:hidden lg:mr-6"
        >
          Dashboard
        </a>
        <span className="max-sm:hidden">Showing: {PERIOD_NAMES[period]}. </span>
        {other && (
          <button
            type="button"
            className="min-h-6 cursor-pointer text-foreground underline decoration-pencil underline-offset-4 hover:decoration-foreground"
            onClick={() => setPeriod(other)}
          >
            Show {PERIOD_NAMES[other].toLowerCase()} instead
          </button>
        )}
      </TopBar>
      {open === HOME ? (
        <header id={HOME.id} className="scroll-mt-28">
          <FrontDoor periods={index.periods} onTour={() => visit(0)} />
        </header>
      ) : (
        <header id={open.id} className="shell scroll-mt-28 pt-8 lg:pt-10">
          <p className="text-[2rem] leading-[1.1] font-semibold tracking-[-0.03em] sm:text-5xl">
            {open.question}
          </p>
          <div className="mt-6">
            <Contents open={open} />
          </div>
          {open.id === "five" && <FakesBeaten period={period} />}
        </header>
      )}
      <main className="shell">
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
