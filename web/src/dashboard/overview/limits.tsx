import { memo } from "react"
import { percent } from "@/lib/format"
import { cn } from "@/lib/utils"
import { fallOn, usesOn, type Book, type Use } from "./board"
import { useNow, type Clock } from "./clock"
import { limitNote, STEP_WORDS, stepSentence } from "./words"

/** The limit sits at this share of the track, so a bar can pass it and still be seen. */
const LINE = 0.75

const Bar = memo(function Bar({ name, used, limit }: Omit<Use, "id">) {
  const digits = limit < 0.1 ? 2 : 1
  const over = used >= limit
  return (
    <li className="grid grid-cols-[1fr_auto] items-baseline gap-x-3">
      <span>{name}</span>
      <span className="text-right">
        <span className="font-medium">{percent(used, digits)}</span>
        <span className="text-muted-foreground">
          {" "}
          of {percent(limit, limit === 0.015 ? 1 : 0)}
        </span>
      </span>
      <span
        aria-hidden="true"
        className="relative col-span-2 mt-0.5 mb-2 block h-1 overflow-hidden bg-raised"
      >
        <span
          className={cn(
            "absolute inset-0 origin-left",
            over ? "bg-against" : "bg-series"
          )}
          style={{
            transform: `scaleX(${Math.min(1, (used / limit) * LINE)})`,
          }}
        />
        <span
          className="absolute inset-y-0 w-0.5 bg-foreground"
          style={{ left: `${LINE * 100}%` }}
        />
      </span>
      {over && <span className="sr-only">Over the line</span>}
    </li>
  )
})

export function Limits({ book, clock }: { book: Book; clock: Clock }) {
  const { row } = useNow(clock)
  const uses = usesOn(book, row)
  const step = book.steps[row]
  return (
    <>
      <ul>
        {uses.map(({ id, name, used, limit }) => (
          <Bar key={id} name={name} used={used} limit={limit} />
        ))}
      </ul>
      <p className="mt-1 flex justify-between gap-3">
        <span>Size of new positions</span>
        <strong>{STEP_WORDS[step]}</strong>
      </p>
      <p className="min-h-10 text-sm leading-5 text-muted-foreground split:min-h-15 roomy:min-h-10">
        {stepSentence(book, step, fallOn(book, row))}
      </p>
      <p className="mt-2 min-h-20 text-sm leading-5 text-muted-foreground">
        {limitNote(uses)}
      </p>
    </>
  )
}
