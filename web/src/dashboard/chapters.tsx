import { Activity, useState, type ReactNode } from "react"
import { Calls } from "@/components/calls"
import { Classrooms } from "@/components/classrooms"
import { Contents, NextChapter } from "@/components/contents"
import { OneDay } from "@/components/day"
import { Dollar } from "@/components/dollar"
import { Drills } from "@/components/drills"
import { Factors } from "@/components/factors"
import { FakesBeaten } from "@/components/fakes-beaten"
import { FireDrill } from "@/components/fire-drill"
import { Calendar } from "@/components/lab-calendar"
import { Desk } from "@/components/lab-desk"
import { News } from "@/components/lab-news"
import { Ready } from "@/components/lab-ready"
import { Selling } from "@/components/lab-selling"
import { Textbook } from "@/components/lab-textbook"
import { LeavingOut } from "@/components/leaving-out"
import { Risk } from "@/components/limits"
import { Lineup } from "@/components/lineup"
import { Markets } from "@/components/markets"
import { Money } from "@/components/money"
import { OrderBook } from "@/components/order-book"
import { Peeking } from "@/components/peeking"
import { Results } from "@/components/results"
import { OneTrade } from "@/components/story"
import { Team } from "@/components/team"
import { Tuning } from "@/components/tuning"
import { Waiting } from "@/components/waiting"
import { YourOwnTrade } from "@/components/your-trade"
import type { Chapter } from "@/lib/chapters"
import { Foldable } from "@/lib/foldable"
import type { Period } from "@/lib/types"
import type { Selection } from "@/lib/use-day-link"

export interface ChaptersProps {
  /** Nothing is open while a tool of the dashboard is in view. */
  open: Chapter | undefined
  period: Period
  other: Period | undefined
  choice: Selection | undefined
  choose: (choice: Selection) => void
  setPeriod: (period: Period) => void
}

/** The parts of the test, from the factors to the order book. */
export default function Chapters({
  open,
  period,
  other,
  choice,
  choose,
  setPeriod,
}: ChaptersProps) {
  const [followed, setFollowed] = useState<string | null>(null)
  const chapters: Record<string, ReactNode> = {
    five: (
      <>
        <FakesBeaten period={period} />
        <Factors period={period} />
        <Team />
      </>
    ),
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
        <Markets period={period} />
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
      {open && <Contents open={open} />}
      {Object.entries(chapters).map(([id, sections]) => (
        // A closed chapter keeps its answers, and reads no data until it is opened.
        <Activity key={id} mode={id === open?.id ? "visible" : "hidden"}>
          {sections}
        </Activity>
      ))}
      {open && <NextChapter after={open} />}
    </>
  )
}
