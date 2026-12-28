import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { nearestFixing } from "@/lib/day"
import { longDate } from "@/lib/format"
import { upTo, type Book, type Happening } from "./board"
import { SPEEDS, useNow, type Clock, type Speed } from "./clock"
import { FILTERS, type Filter } from "./words"

const Arrow = ({ back = false }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4">
    <path
      d={back ? "M10.5 2.5 5 8l5.5 5.5" : "M5.5 2.5 11 8l-5.5 5.5"}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
    />
  </svg>
)

/** It stays in view, because every panel below shows this day. */
export function DayBar({ book, clock }: { book: Book; clock: Clock }) {
  const { row, playing } = useNow(clock)
  const atEnd = row === book.last
  return (
    <div className="sticky top-[6.1rem] z-20 -mx-4 mb-3 flex items-center gap-2 border-b border-border bg-background px-4 py-2 sm:-mx-6 sm:px-6">
      <p
        aria-live={playing ? "off" : "polite"}
        className="mr-auto text-lg leading-6 font-semibold sm:text-2xl sm:leading-8"
      >
        {longDate(book.dates[row])}
      </p>
      <Button
        variant="outline"
        size="icon"
        aria-label="Previous day"
        disabled={row === 0}
        onClick={() => clock.go(row - 1)}
      >
        <Arrow back />
      </Button>
      <Button
        variant="outline"
        size="icon"
        aria-label="Next day"
        disabled={atEnd}
        onClick={() => clock.go(row + 1)}
      >
        <Arrow />
      </Button>
      <Button
        className="w-20 sm:w-24"
        aria-label={
          playing ? "Pause" : atEnd ? "Play from the first day" : "Play"
        }
        onClick={() => (playing ? clock.pause() : clock.play())}
      >
        {playing ? "Pause" : "Play"}
      </Button>
    </div>
  )
}

/** Any day of the period. A weekend or a holiday goes to the fixing before it. */
function GoTo({ book, clock }: { book: Book; clock: Clock }) {
  const { row } = useNow(clock)
  const day = book.dates[row]
  // While somebody types a year, the text is not a day of the test yet.
  const [draft, setDraft] = useState<{ row: number; text: string }>()
  return (
    <label className="grid gap-1 text-sm">
      Go to a date
      <Input
        type="date"
        className="w-40"
        min={book.dates[0]}
        max={book.dates[book.last]}
        value={draft?.row === row ? draft.text : day}
        onChange={(event) => {
          const text = event.target.value
          const inside = text >= book.dates[0] && text <= book.dates[book.last]
          const found = inside ? nearestFixing(book.dates, text) : null
          const next = found ? book.dates.indexOf(found) : row
          setDraft({ row: next, text })
          if (found) clock.go(next)
        }}
        onBlur={() => setDraft(undefined)}
      />
    </label>
  )
}

export function Travel({
  book,
  clock,
  events,
  filter,
  speed,
  onFilter,
  onSpeed,
}: {
  book: Book
  clock: Clock
  events: Happening[]
  filter: Filter
  speed: Speed
  onFilter: (filter: Filter) => void
  onSpeed: (speed: Speed) => void
}) {
  const { row } = useNow(clock)
  const before = events[upTo(events, row - 1) - 1]
  const after = events[upTo(events, row)]
  return (
    <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-sm">
          Jump to an event
          <select
            value={filter}
            onChange={(event) => onFilter(event.target.value as Filter)}
            className="h-11 w-46 rounded-lg border border-input bg-raised px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring"
          >
            {Object.entries(FILTERS).map(([id, { name }]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <Button
          variant="outline"
          size="icon"
          aria-label="Event before this day"
          disabled={!before}
          onClick={() => clock.go(before.row)}
        >
          <Arrow back />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Next event"
          disabled={!after}
          onClick={() => clock.go(after.row)}
        >
          <Arrow />
        </Button>
      </div>
      <GoTo book={book} clock={clock} />
      <div className="grid gap-1 text-sm">
        <span id="speed-label">Days a second</span>
        <ToggleGroup
          variant="outline"
          spacing={0}
          aria-labelledby="speed-label"
          value={[String(speed)]}
          onValueChange={(value) =>
            value[0] && onSpeed(Number(value[0]) as Speed)
          }
        >
          {SPEEDS.map((n) => (
            <ToggleGroupItem key={n} value={String(n)} className="w-12">
              {n}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    </div>
  )
}
