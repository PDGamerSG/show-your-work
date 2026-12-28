import { memo } from "react"
import { actionColour } from "@/components/marks"
import { date, signedMoney } from "@/lib/format"
import { cn } from "@/lib/utils"
import { upTo, type Book, type Happening } from "./board"
import { useNow, type Clock } from "./clock"
import { happeningLabel, happeningWords } from "./words"

const SHOWN = 30

const Entry = memo(function Entry({
  event,
  day,
  clock,
}: {
  event: Happening
  day: string
  clock: Clock
}) {
  const profit = event.kind === "closed" ? event.value : undefined
  return (
    <li className="border-b border-border last:border-b-0">
      <button
        type="button"
        aria-label={`${date(day)}. ${happeningLabel(event)}. Go to this day`}
        onClick={() => clock.go(event.row)}
        className="grid min-h-11 w-full cursor-pointer grid-cols-[5.5rem_2.5rem_1fr_auto] items-center gap-x-1 px-4 py-1.5 text-left text-sm leading-5 outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:min-h-9 sm:px-5"
      >
        <span className="text-muted-foreground">{date(day)}</span>
        <span className="font-semibold">{event.currency ?? "All"}</span>
        <span>{happeningWords(event)}</span>
        <span
          className={cn(
            "pl-2 text-right font-medium",
            profit !== undefined && actionColour(profit)
          )}
        >
          {profit !== undefined && signedMoney(profit)}
        </span>
      </button>
    </li>
  )
})

const Entries = memo(function Entries({
  book,
  clock,
  events,
  count,
}: {
  book: Book
  clock: Clock
  events: Happening[]
  /** How many of them had happened by the chosen day. */
  count: number
}) {
  if (count === 0)
    return (
      <p className="px-4 text-muted-foreground sm:px-5">
        Nothing yet. The first event is still to come.
      </p>
    )
  return (
    <ol>
      {events
        .slice(Math.max(0, count - SHOWN), count)
        .reverse()
        .map((event) => (
          <Entry
            key={event.id}
            event={event}
            day={book.dates[event.row]}
            clock={clock}
          />
        ))}
    </ol>
  )
})

export function Log({
  book,
  clock,
  events,
}: {
  book: Book
  clock: Clock
  events: Happening[]
}) {
  const { row } = useNow(clock)
  return (
    <div
      role="region"
      aria-label="Events up to this day, newest first"
      tabIndex={0}
      className="-mx-4 h-80 overflow-y-auto border-t border-border outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:-mx-5"
    >
      <Entries
        book={book}
        clock={clock}
        events={events}
        count={upTo(events, row)}
      />
    </div>
  )
}
