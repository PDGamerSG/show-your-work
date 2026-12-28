import { Activity, Suspense, useState } from "react"
import { ChapterBrief } from "@/components/chapter-brief"
import { Contents, NextChapter } from "@/components/contents"
import { Loader } from "@/components/loader"
import type { Chapter } from "@/lib/chapters"
import { part, type Part } from "@/lib/ready"
import type { ChapterProps } from "./chapters/props"

/** Each part is a file of its own, so opening one does not wait for the others. */
export const PARTS: Record<string, Part<ChapterProps>> = {
  five: part(() => import("./chapters/five")),
  decisions: part(() => import("./chapters/decisions")),
  result: part(() => import("./chapters/result")),
  risks: part(() => import("./chapters/risks")),
  checks: part(() => import("./chapters/checks")),
  lab: part(() => import("./chapters/lab")),
  book: part(() => import("./chapters/book")),
}

/** The parts of the test, from the factors to the order book. Nothing is open while a tool is in view. */
export function Chapters({
  open,
  ...props
}: ChapterProps & { open: Chapter | undefined }) {
  const [visited, setVisited] = useState<string[]>([])
  if (open && !visited.includes(open.id)) setVisited([...visited, open.id])
  return (
    <>
      {open && <ChapterBrief of={open} />}
      {open && <Contents open={open} />}
      {visited.map((id) => {
        const { Screen } = PARTS[id]
        return (
          // A closed part keeps its answers. One that was never opened reads no data.
          <Activity key={id} mode={id === open?.id ? "visible" : "hidden"}>
            <Suspense
              fallback={
                <Loader what={open?.name ?? ""} className="h-[70svh]" />
              }
            >
              <Screen {...props} />
            </Suspense>
          </Activity>
        )
      })}
      {open && <NextChapter after={open} />}
    </>
  )
}
