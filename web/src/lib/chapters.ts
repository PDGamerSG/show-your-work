import { useEffect, useState } from "react"
import { STOPS } from "./tour"

export interface Chapter {
  id: string
  name: string
  /** What a reader finds there. Shown on the link at the end of the chapter before. */
  question: string
  sections: [id: string, name: string][]
  /** True where no section follows the choice of years, so the switch is hidden. */
  allYears?: boolean
}

/** The parts of the test in reading order. A section's id is also its address, for example #tuning. */
export const CHAPTERS: Chapter[] = [
  {
    id: "five",
    name: "Factors",
    question: "Does each factor earn its place?",
    sections: [
      ["factors", "The five factors"],
      ["team", "Pick your team"],
    ],
  },
  {
    id: "decisions",
    name: "Decisions",
    question: "How does it decide?",
    sections: [
      ["lineup", "The lineup"],
      ["day", "One day"],
      ["trade", "One trade"],
      ["your-trade", "Your own trade"],
      ["calls", "Your call first"],
    ],
  },
  {
    id: "result",
    name: "Results",
    question: "Did it make money?",
    sections: [
      ["results", "Both tests"],
      ["markets", "Nine currencies"],
      ["tuning", "Tuning"],
      ["leaving-out", "Leaving one out"],
      ["money", "Money"],
    ],
  },
  {
    id: "risks",
    name: "Risk",
    question: "What could go wrong?",
    sections: [
      ["dollar", "One bet or many"],
      ["risk", "Crashes and limits"],
      ["rules-off", "One rule off"],
      ["fire-drill", "Bigger bets"],
      ["drills", "Drills"],
      ["waiting", "The wait"],
    ],
  },
  {
    id: "checks",
    name: "Checks",
    question: "Can we trust the test itself?",
    allYears: true,
    sections: [
      ["peek", "Did it peek?"],
      ["noticing", "Could we notice?"],
      ["classrooms", "Made-up schools"],
    ],
  },
  {
    id: "lab",
    name: "Lab",
    question: "Would another idea do better?",
    allYears: true,
    sections: [
      ["textbook", "Textbook rules"],
      ["selling", "When to sell"],
      ["calendar", "Seasons and rate news"],
      ["desk", "The order desk"],
      ["news", "The news desk"],
      ["ready", "Before real money"],
    ],
  },
  {
    id: "book",
    name: "Order book",
    question: "How does a trade happen?",
    sections: [["order-book", "The order book"]],
  },
]

/** "#day=2020-02-19-JPY&period=final" -> "day" */
export const placeIn = (hash: string) => hash.slice(1).split(/[=&]/)[0]

/** The chapter with this section in it. The tools of the dashboard are in none. */
export const chapterOf = (place: string): Chapter | undefined =>
  CHAPTERS.find(
    (c) => c.id === place || c.sections.some(([id]) => id === place)
  )

/** The address that starts the tour, so that a link from another page can. */
export const TOUR = "tour"

/** Side stories. They stay closed until a reader opens them or follows a link to one. */
export const FOLDED = ["drills", "waiting", "classrooms"]

const READER_MOVES = ["wheel", "touchstart", "keydown", "pointerdown"]
const SETTLED_MS = 4000

/** Go to a section, and keep it in view while the data above it loads. Stops when the reader moves. */
function stayAt(id: string, section: string): () => void {
  const go = () => {
    // A decision may still be loading. Keep its section in view until it arrives.
    const target =
      document.getElementById(id) ?? document.getElementById(section)
    target?.scrollIntoView({ behavior: "instant" })
    // On a short screen, make room for the control above the tour bar. Not for a stop at the top.
    if (id !== section && chapterOf(section)?.id !== id) {
      document
        .getElementById(section)
        ?.querySelector("[data-tour-control]")
        ?.scrollIntoView({ behavior: "instant", block: "nearest" })
    }
  }
  const growing = new ResizeObserver(go)
  const stop = () => {
    growing.disconnect()
    clearTimeout(timer)
    READER_MOVES.forEach((move) => window.removeEventListener(move, stop))
  }
  const timer = setTimeout(stop, SETTLED_MS)
  READER_MOVES.forEach((move) => window.addEventListener(move, stop))
  go()
  growing.observe(document.body)
  return stop
}

/** Where a stop of the tour opens: at the top of its part, or at the place to read. */
function stopAt(step: number) {
  const { id, target, top } = STOPS[step]
  return { place: id, target: top ? chapterOf(id)!.id : target, step }
}

function address() {
  const place = placeIn(window.location.hash)
  if (place === TOUR) return stopAt(0)
  return { place, target: place, step: -1 }
}

/** One scroll owner for both ordinary links and the tour. */
export function useChapter() {
  const [page, setPage] = useState(address)
  useEffect(() => {
    const follow = () => setPage(address())
    window.addEventListener("hashchange", follow)
    return () => window.removeEventListener("hashchange", follow)
  }, [])

  function visit(step: number) {
    const next = stopAt(step)
    // Push the section address without starting the browser's own scroll.
    if (location.hash !== "#" + next.place)
      history.pushState(null, "", "#" + next.place)
    setPage(next)
  }

  function closeTour() {
    // Otherwise a reload would start the tour again.
    if (placeIn(location.hash) === TOUR)
      history.replaceState(history.state, "", "#" + page.place)
    setPage({ place: page.place, target: "", step: -1 })
  }

  useEffect(() => {
    if (page.target) return stayAt(page.target, page.place)
  }, [page])
  return { open: chapterOf(page.place), step: page.step, visit, closeTour }
}
