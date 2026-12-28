import { useEffect, useState } from "react"

export interface Chapter {
  id: string
  name: string
  /** What a reader finds there. Shown on the link at the end of the chapter before. */
  question: string
  sections: [id: string, name: string][]
}

/** The book in reading order. A section's id is also its address, for example #tuning. */
export const CHAPTERS: Chapter[] = [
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
      ["fire-drill", "Bigger bets"],
      ["drills", "Drills"],
      ["waiting", "The wait"],
    ],
  },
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
    id: "checks",
    name: "Checks",
    question: "Can we trust the test itself?",
    sections: [
      ["peek", "Did it peek?"],
      ["classrooms", "Made-up schools"],
    ],
  },
]

/** "#day=2020-02-19-JPY&period=final" -> "day" */
export const placeIn = (hash: string) => hash.slice(1).split(/[=&]/)[0]

/** The chapter with this section in it. An unknown address opens the first one. */
export const chapterOf = (place: string): Chapter =>
  CHAPTERS.find(
    (c) => c.id === place || c.sections.some(([id]) => id === place)
  ) ?? CHAPTERS[0]

const READER_MOVES = ["wheel", "touchstart", "keydown", "pointerdown"]
const SETTLED_MS = 4000

/** Go to a section, and keep it in view while the data above it loads. Stops when the reader moves. */
function stayAt(id: string): () => void {
  const go = () =>
    document.getElementById(id)?.scrollIntoView({ behavior: "instant" })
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

/** The chapter the address points at. Goes to the section once its chapter is open. */
export function useChapter(): Chapter {
  const [hash, setHash] = useState(() => window.location.hash)
  useEffect(() => {
    const follow = () => setHash(window.location.hash)
    window.addEventListener("hashchange", follow)
    return () => window.removeEventListener("hashchange", follow)
  }, [])
  const place = placeIn(hash)
  const chapter = chapterOf(place)
  useEffect(() => (place ? stayAt(place) : undefined), [place])
  return chapter
}
