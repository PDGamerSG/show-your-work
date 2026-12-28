import { useEffect, useState } from "react"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { Decision } from "@/components/day-detail"
import { DaySheet } from "@/components/day-sheet"
import { DownloadTrades, ShareDay } from "@/components/day-share"
import type { Override } from "@/components/overrule"
import { Section } from "@/components/section"
import { Await, Nothing } from "@/components/states"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { load } from "@/lib/data"
import { nearestFixing, storyOn } from "@/lib/day"
import { date, longDate } from "@/lib/format"
import type { Days, Period, Story } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { dayHash, type Selection } from "@/lib/use-day-link"

interface DayProps {
  period: Period
  choice?: Selection
  choose: (choice: Selection) => void
  onFollow: (storyId: string) => void
}

export function OneDay(props: DayProps) {
  const { period } = props
  const data = useData(`days/${period}`, () => load.days(period))
  const stories = useData(`stories/${period}`, () => load.stories(period))
  return (
    <Section
      id="day"
      title="One day, one decision"
      intro={
        <p>
          Pick a past day in{" "}
          {period === "development" ? "practice" : "the final test"}. These were
          the orders for the next trading day.
        </p>
      }
      notes={
        data.status === "ready" && data.data.dates.length > 0
          ? [
              ["Days on file", data.data.dates.length.toLocaleString("en-US")],
              ["First", date(data.data.dates[0])],
              ["Last", date(data.data.dates.at(-1))],
            ]
          : []
      }
    >
      <Await
        // The first story picks the opening day, so wait for both files.
        from={stories.status === "loading" ? stories : data}
        what="the list of days"
        height={640}
      >
        {(days) =>
          days.dates.length === 0 ? (
            <Nothing title="No days on file">
              The daily decisions have not been written for this period.
            </Nothing>
          ) : (
            <Picker
              key={period}
              days={days}
              {...props}
              stories={stories.status === "ready" ? stories.data : []}
            />
          )
        }
      </Await>
    </Section>
  )
}

function Picker({
  days,
  period,
  stories,
  onFollow,
  choice,
  choose,
}: DayProps & { days: Days; stories: Story[] }) {
  const start = stories[0]
    ? { date: stories[0].decided, currency: stories[0].currency }
    : days.featured[0]
  const selected = choice && days.dates.includes(choice.date) ? choice : start
  const day = nearestFixing(days.dates, selected?.date ?? days.dates.at(-1)!)!
  const currency = selected?.currency ?? "EUR"
  // A period switch from a shared day must wait for the new period's starting day.
  useEffect(() => {
    if (history.state?.needsDay && history.state.book.period === period) {
      const choice = { date: day, currency }
      history.replaceState(
        { book: { period, choice } },
        "",
        dayHash(period, choice)
      )
    }
  }, [day, currency, period])

  const [draft, setDraft] = useState<{ day: string; typed: string }>()
  const typed = draft?.day === day ? draft.typed : day
  // Overrides live here only. They are never saved and never reach the results.
  const [overrides, setOverrides] = useState<Record<string, Override>>({})
  const place = days.dates.indexOf(day)
  const previous = days.dates[place - 1]
  const year = day.slice(0, 4)
  const priorYear = previous?.slice(0, 4) ?? year
  const records = useData(`year/${period}/${year}/${priorYear}`, () =>
    Promise.all([load.year(period, year), load.year(period, priorYear)])
  )

  const first = days.dates[0]
  const last = days.dates[days.dates.length - 1]
  const examples = [
    ...days.featured,
    {
      date: last,
      currency,
      title:
        period === "final"
          ? "The last day in the test"
          : "The last day in practice",
      note: "Past data only. Not advice.",
    },
  ]
  const featured = examples.find(
    (f) => f.date === day && f.currency === currency
  )
  const inRange = typed >= first && typed <= last

  function show(next: string, nextCurrency = currency) {
    setDraft(undefined)
    choose({ date: next, currency: nextCurrency })
  }

  return (
    <div>
      <div>
        <p id="featured" className="text-base font-bold">
          Days worth a look
        </p>
        <ul aria-labelledby="featured" className="mt-2 flex flex-wrap gap-2">
          {examples.map((f) => (
            <li key={f.title}>
              <Button
                variant="outline"
                aria-pressed={f === featured}
                className="h-auto max-w-full text-left whitespace-normal aria-pressed:bg-primary aria-pressed:text-primary-foreground motion-reduce:transition-none"
                onClick={() => {
                  const found = nearestFixing(days.dates, f.date)
                  if (found) show(found, f.currency)
                }}
              >
                {f.title}
              </Button>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 flex flex-wrap items-end gap-2">
        <Field className="w-auto" data-invalid={!inRange || undefined}>
          <FieldLabel htmlFor="day-date">Date</FieldLabel>
          <Input
            id="day-date"
            type="date"
            min={first}
            max={last}
            value={typed}
            aria-invalid={!inRange || undefined}
            aria-describedby="day-help"
            className="w-44"
            onChange={(event) => {
              const value = event.target.value
              const found =
                value >= first && value <= last
                  ? nearestFixing(days.dates, value)
                  : null
              setDraft({ day: found ?? day, typed: value })
              if (found) choose({ date: found, currency })
            }}
          />
        </Field>
        <Button
          variant="outline"
          size="icon"
          aria-label="Day before"
          disabled={place <= 0}
          onClick={() => show(days.dates[place - 1])}
        >
          <ChevronLeftIcon />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Day after"
          disabled={place >= days.dates.length - 1}
          onClick={() => show(days.dates[place + 1])}
        >
          <ChevronRightIcon />
        </Button>
      </div>
      <p
        id="day-help"
        role="status"
        className="mt-2 text-base leading-6 text-muted-foreground"
      >
        {!inRange
          ? `Choose a date from ${date(first)} to ${date(last)}. Still showing ${longDate(day)}.`
          : typed !== day
            ? `There was no price on ${longDate(typed)}. Showing ${longDate(day)}.`
            : longDate(day)}
      </p>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <ShareDay
          key={day + currency}
          period={period}
          choice={{ date: day, currency }}
          choose={choose}
        />
        <DownloadTrades period={period} />
      </div>
      <div className="mt-6">
        <Await from={records} what="the decisions for that year" height={560}>
          {([data, prior]) => {
            const record = data[day]
            if (!record || record.currencies.length === 0) {
              return (
                <Nothing title="No decision on file">
                  Nothing was written down for {date(day)}. Try the day before
                  or after.
                </Nothing>
              )
            }
            const decision =
              record.currencies.find((c) => c.currency === currency) ??
              record.currencies[0]
            const id = `${day}-${decision.currency}`
            const story = storyOn(stories, day, decision.currency)
            return (
              <>
                <DaySheet
                  rows={record.currencies}
                  selected={decision.currency}
                  before={prior[previous]?.currencies}
                  previous={previous}
                  onPick={(code) => show(day, code)}
                />
                <p role="status" className="sr-only">
                  Showing {decision.currency} for {date(day)} below.
                </p>
                <Decision
                  key={id}
                  decision={decision}
                  day={day}
                  note={featured?.note}
                  sizeFactor={record.size_factor}
                  onFollow={story && (() => onFollow(story.id))}
                  override={overrides[id]}
                  onOverride={(value) =>
                    setOverrides((all) => {
                      const rest = Object.fromEntries(
                        Object.entries(all).filter(([key]) => key !== id)
                      )
                      return value ? { ...rest, [id]: value } : rest
                    })
                  }
                />
              </>
            )
          }}
        </Await>
      </div>
    </div>
  )
}
