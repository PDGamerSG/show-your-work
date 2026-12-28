import {
  Children,
  startTransition,
  useEffect,
  useState,
  type ReactNode,
} from "react"
import { chapterOf, placeIn } from "@/lib/chapters"

/** Sections that must be there at once: the first, or all down to the one that the address names. */
function needed(): number {
  const place = placeIn(window.location.hash)
  const at = chapterOf(place)?.sections.findIndex(([id]) => id === place) ?? 0
  return at > 0 ? at + 2 : 1
}

/** A part of the test is many screens long. Draw what a reader sees first, then the rest one by one. */
export function Staged({ children }: { children: ReactNode }) {
  const sections = Children.toArray(children)
  const [drawn, setDrawn] = useState(needed)
  const done = drawn >= sections.length
  useEffect(() => {
    if (done) return
    const timer = setTimeout(
      () => startTransition(() => setDrawn((n) => n + 1)),
      30
    )
    return () => clearTimeout(timer)
  }, [drawn, done])
  return sections.slice(0, drawn)
}
