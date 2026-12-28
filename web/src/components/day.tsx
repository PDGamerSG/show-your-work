import { useState } from "react"
import { motion, useReducedMotion } from "motion/react"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { actionColour, actionValue, VoteShape } from "@/components/marks"
import { Part, Section } from "@/components/section"
import { Await, Nothing } from "@/components/states"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { load } from "@/lib/data"
import {
  ACTIONS,
  CURRENCY_NAMES,
  ENTER_VOTES,
  FACTORS,
  gateText,
  nearestFixing,
  orderText,
  outcome,
  sizeText,
  splitSentence,
  storyOn,
  voteWord,
} from "@/lib/day"
import { date, longDate, percent, signedPercent } from "@/lib/format"
import type { Action, DayDecision, Days, Period, Story } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"

interface Override {
  action: Action
  reason: string
}

export function OneDay({
  period,
  onFollow,
}: {
  period: Period
  /** Shows one trade in the next section. */
  onFollow: (storyId: string) => void
}) {
  const data = useData(`days/${period}`, () => load.days(period))
  const stories = useData(`stories/${period}`, () => load.stories(period))
  return (
    <Section
      id="day"
      title="One day, one decision"
      intro={
        <p>
          Pick a day and a currency. This is what the system knew then, and what
          it decided for the next day.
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
              period={period}
              stories={stories.status === "ready" ? stories.data : []}
              onFollow={onFollow}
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
}: {
  days: Days
  period: Period
  stories: Story[]
  onFollow: (storyId: string) => void
}) {
  const start = stories[0]
    ? { date: stories[0].decided, currency: stories[0].currency }
    : days.featured[0]
  const [day, setDay] = useState(() =>
    nearestFixing(days.dates, start?.date ?? days.dates.at(-1)!)!
  )
  const [typed, setTyped] = useState(day)
  const [currency, setCurrency] = useState(start?.currency ?? "EUR")
  // Overrides live here only. They are never saved and never reach the results.
  const [overrides, setOverrides] = useState<Record<string, Override>>({})
  const year = useData(`year/${period}/${day.slice(0, 4)}`, () =>
    load.year(period, day.slice(0, 4))
  )

  const place = days.dates.indexOf(day)
  const featured = days.featured.find(
    (f) => f.date === day && f.currency === currency
  )
  const first = days.dates[0]
  const last = days.dates[days.dates.length - 1]
  const inRange = typed >= first && typed <= last

  function show(next: string, nextCurrency = currency) {
    setDay(next)
    setTyped(next)
    setCurrency(nextCurrency)
  }

  return (
    <div>
      {days.featured.length > 0 && (
        <div>
          <p id="featured" className="text-base font-bold">
            Days worth a look
          </p>
          <ul aria-labelledby="featured" className="mt-2 flex flex-wrap gap-2">
            {days.featured.map((f) => (
              <li key={`${f.date}${f.currency}`}>
                <Button
                  variant="outline"
                  aria-pressed={f === featured}
                  className="h-auto max-w-full text-left whitespace-normal aria-pressed:bg-primary aria-pressed:text-primary-foreground"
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
      )}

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
              setTyped(value)
              const found =
                value >= first && value <= last
                  ? nearestFixing(days.dates, value)
                  : null
              if (found) setDay(found)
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

      <div className="mt-6">
        <Await from={year} what="the decisions for that year" height={560}>
          {(data) => {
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
                <p id="currency-label" className="text-base font-bold">
                  Currency, with that day's decision
                </p>
                <ToggleGroup
                  variant="outline"
                  spacing={2}
                  aria-labelledby="currency-label"
                  value={[decision.currency]}
                  onValueChange={(value) =>
                    value[0] && setCurrency(String(value[0]))
                  }
                  className="mt-2 grid w-full max-w-xl grid-cols-3 sm:grid-cols-5"
                >
                  {record.currencies.map((c) => (
                    <ToggleGroupItem
                      key={c.currency}
                      value={c.currency}
                      aria-label={`${CURRENCY_NAMES[c.currency] ?? c.currency}, ${c.action}`}
                      className="group/item justify-between gap-2 font-mono"
                    >
                      {c.currency}
                      <VoteShape
                        value={actionValue(c.action)}
                        className={cn(
                          actionColour(actionValue(c.action)),
                          "group-aria-pressed/item:text-current"
                        )}
                      />
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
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

function Decision({
  decision,
  day,
  note,
  sizeFactor,
  onFollow,
  override,
  onOverride,
}: {
  decision: DayDecision
  day: string
  note: string | undefined
  sizeFactor: number | null
  onFollow: (() => void) | undefined
  override: Override | undefined
  onOverride: (value: Override | null) => void
}) {
  const { answer, reason } = splitSentence(decision.sentence)
  const value = actionValue(decision.action)
  const [justMarked, setJustMarked] = useState(false)
  return (
    <article
      aria-label={`Decision for ${CURRENCY_NAMES[decision.currency] ?? decision.currency}, ${date(day)}`}
      className="mt-10"
    >
      <h3 className="text-4xl leading-[1.1] font-extrabold sm:text-[3.25rem]">
        <VoteShape
          value={value}
          className={cn(
            "mr-3 size-[0.72em] align-[-0.04em]",
            actionColour(value)
          )}
        />
        {answer}
      </h3>
      {reason && (
        <p className="mt-4 max-w-[44rem] text-[1.375rem] leading-[1.55] sm:text-2xl sm:leading-[1.5]">
          <span className="marker">{reason}</span>
        </p>
      )}
      {note && (
        <p className="mt-4 max-w-[42rem] text-muted-foreground">{note}</p>
      )}
      <p className="mt-4 text-base leading-6 text-muted-foreground">
        Uses only what was published by {date(day)}. Record{" "}
        <span className="font-mono">
          {day}-{decision.currency}
        </span>
      </p>
      {onFollow && (
        <p className="mt-4">
          <a href="#trade" onClick={onFollow}>
            Follow this trade from start to finish
          </a>
        </p>
      )}

      {override && (
        <Mark
          override={override}
          system={decision.action}
          takeFocus={justMarked}
          onRemove={() => onOverride(null)}
        />
      )}

      <Votes decision={decision} />

      <Part title="What would have changed it">
        <p className="max-w-[42rem]">
          {decision.flip || "Nothing is recorded for this day."}
        </p>
        <p className="mt-1 text-base leading-6 text-muted-foreground">
          The risk check would still have the last word, and the market would
          not have changed.
        </p>
      </Part>

      <Risk decision={decision} sizeFactor={sizeFactor} />
      <Outcome decision={decision} />
      {!override && (
        <Overrule
          system={decision.action}
          onSave={(value) => {
            setJustMarked(true)
            onOverride(value)
          }}
        />
      )}
    </article>
  )
}

function Votes({ decision }: { decision: DayDecision }) {
  const net = decision.net_votes
  return (
    <Part title="Five votes">
      <ul className="border-y border-foreground/30">
        {FACTORS.map((factor, i) => {
          const vote = decision.votes[i] ?? 0
          return (
            <li
              key={factor.id}
              className="grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-1.5 border-b border-border py-3 last:border-b-0 md:grid-cols-[13rem_minmax(8rem,1fr)_6.5rem_minmax(0,1fr)]"
            >
              <span className="leading-snug">
                <strong className="font-heading">{factor.name}</strong>
                <span className="block text-base leading-snug text-muted-foreground">
                  {factor.question}
                </span>
              </span>
              <span
                className={cn(
                  "flex items-center gap-2 font-bold md:order-3",
                  actionColour(vote)
                )}
              >
                <VoteShape value={vote} />
                {voteWord(vote)}
              </span>
              <span
                aria-hidden="true"
                className="relative col-span-2 h-5 md:order-2 md:col-span-1"
              >
                <span className="absolute inset-y-0 left-1/2 w-px bg-foreground" />
                {vote !== 0 && (
                  <span
                    className={cn(
                      "absolute inset-y-0.5 w-[46%]",
                      vote > 0
                        ? "left-1/2 rounded-r-lg bg-for"
                        : "right-1/2 rounded-l-lg bg-against"
                    )}
                  />
                )}
                {vote === 0 && (
                  <span className="absolute inset-y-0.5 left-[calc(50%-4px)] w-[9px] border-2 border-noview bg-background" />
                )}
              </span>
              <span className="col-span-2 text-base leading-snug md:order-4 md:col-span-1">
                {decision.readings[i] ?? "No reading"}
              </span>
            </li>
          )
        })}
      </ul>
      <p className="mt-3 max-w-[42rem]">
        <strong>
          Net vote: {net > 0 ? "+" : net < 0 ? "−" : ""}
          {Math.abs(net)}.
        </strong>{" "}
        A new trade needs +{ENTER_VOTES} to buy or −{ENTER_VOTES} to sell.
      </p>
    </Part>
  )
}

/** Small facts with a plain bar. All bars in one list share a scale. */
function Risk({
  decision,
  sizeFactor,
}: {
  decision: DayDecision
  sizeFactor: number | null
}) {
  const out = !decision.weight
  return (
    <Part title="Risk check">
      <p className="max-w-[42rem]">
        <strong>{gateText(decision.gate, decision.order)}</strong>{" "}
        {orderText(decision.order)}.
      </p>
      {out ? (
        <p className="mt-1 max-w-[42rem]">
          {decision.order === "close"
            ? "The position stays open until then, so it can still gain or lose. After that, nothing is at risk."
            : "No money was put at risk, so the planned loss and the stress loss are both zero."}
        </p>
      ) : (
        <dl className="mt-4 grid max-w-3xl gap-x-8 gap-y-5 sm:grid-cols-3">
          <Fact name="Size" value={percent(Math.abs(decision.weight ?? 0))}>
            {sizeText(decision)}
          </Fact>
          <Fact name="Planned loss" value={percent(decision.planned_loss, 2)}>
            of the balance, if the stop works
          </Fact>
          <Fact name="Stress loss" value={percent(decision.stress_loss, 2)}>
            of the balance, if the price jumps past the stop
          </Fact>
        </dl>
      )}
      {sizeFactor !== null && sizeFactor < 1 && (
        <p className="mt-3 max-w-[42rem]">
          {sizeFactor === 0
            ? "Trading was paused that day after a large fall."
            : `Sizes were cut to ${percent(sizeFactor, 0)} that day after a fall.`}
        </p>
      )}
    </Part>
  )
}

function Fact({
  name,
  value,
  children,
}: {
  name: string
  value: string
  children: React.ReactNode
}) {
  return (
    <div>
      <dt className="font-bold">{name}</dt>
      <dd>
        <span className="block font-heading text-3xl leading-tight font-bold">
          {value}
        </span>
        <span className="block text-base leading-snug text-muted-foreground">
          {children}
        </span>
      </dd>
    </div>
  )
}

/** The button that opened this is gone, so the focus moves to what it opened. */
const focusOnce = (element: HTMLElement | null) => element?.focus()

function Outcome({ decision }: { decision: DayDecision }) {
  const [open, setOpen] = useState(false)
  const { headline, note } = outcome(decision)
  return (
    <Part title="What happened next">
      {open ? (
        <div
          ref={focusOnce}
          tabIndex={-1}
          className="max-w-[42rem] outline-none"
        >
          <p className="font-heading text-2xl font-bold">
            {headline}{" "}
            {decision.next_20 !== null && (
              <span className="whitespace-nowrap">
                {signedPercent(decision.next_20)}
              </span>
            )}
          </p>
          <p className="mt-1">
            {decision.next_20 !== null &&
              "Over the next 20 fixings, about a month, against the dollar. "}
            {note}
          </p>
        </div>
      ) : (
        <>
          <p className="mb-3 max-w-[42rem]">
            Decide what you would have done first. The system did not know this
            either.
          </p>
          <Button variant="outline" onClick={() => setOpen(true)}>
            Show what happened next
          </Button>
        </>
      )}
    </Part>
  )
}

function Overrule({
  system,
  onSave,
}: {
  system: Action
  onSave: (value: Override) => void
}) {
  const [open, setOpen] = useState(false)
  const [action, setAction] = useState<Action | null>(null)
  const [reason, setReason] = useState("")
  const [tried, setTried] = useState(false)
  const noAction = tried && !action
  const noReason = tried && !reason.trim()

  return (
    <Part title="Do you disagree?">
      {!open ? (
        <>
          <p className="mb-3 max-w-[42rem]">
            You can overrule the system. Both answers are kept, and the backtest
            does not change.
          </p>
          <Button variant="outline" onClick={() => setOpen(true)}>
            Overrule this decision
          </Button>
        </>
      ) : (
        <form
          noValidate
          className="max-w-xl"
          onSubmit={(event) => {
            event.preventDefault()
            setTried(true)
            if (action && reason.trim())
              onSave({ action, reason: reason.trim() })
          }}
        >
          <FieldGroup>
            <FieldSet>
              <FieldLegend>
                The system says {system}. What do you say?
              </FieldLegend>
              <ToggleGroup
                variant="outline"
                aria-label="Your answer"
                value={action ? [action] : []}
                onValueChange={(value) =>
                  setAction((value[0] as Action | undefined) ?? null)
                }
              >
                {ACTIONS.filter((a) => a !== system).map((a) => (
                  <ToggleGroupItem key={a} value={a}>
                    <VoteShape value={actionValue(a)} />
                    {a}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              {noAction && <FieldError>Choose your answer.</FieldError>}
            </FieldSet>
            <Field data-invalid={noReason || undefined}>
              <FieldLabel htmlFor="reason">Why?</FieldLabel>
              <Textarea
                id="reason"
                rows={3}
                maxLength={400}
                value={reason}
                aria-invalid={noReason || undefined}
                aria-describedby="reason-help"
                onChange={(event) => setReason(event.target.value)}
              />
              <FieldDescription id="reason-help">
                Kept on this page only. It is gone when you close or reload the
                page.
              </FieldDescription>
              {noReason && (
                <FieldError>
                  Write a reason. An answer without one cannot be checked later.
                </FieldError>
              )}
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button type="submit">Overrule this decision</Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
            </div>
          </FieldGroup>
        </form>
      )}
    </Part>
  )
}

/** The only place magenta is used: a person's pen. */
function Mark({
  override,
  system,
  takeFocus,
  onRemove,
}: {
  override: Override
  system: Action
  takeFocus: boolean
  onRemove: () => void
}) {
  const still = useReducedMotion()
  return (
    <motion.section
      aria-label="Your answer"
      ref={takeFocus ? focusOnce : undefined}
      tabIndex={-1}
      initial={still ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
      className="mt-8 max-w-[44rem] border-l-4 border-pen pl-5 outline-none"
    >
      <p className="font-heading text-2xl leading-tight font-bold text-pen">
        <VoteShape
          value={actionValue(override.action)}
          className="mr-2 size-5"
        />
        You say {override.action}
      </p>
      <p className="mt-2 break-words text-pen">{override.reason}</p>
      <p className="mt-2">
        The system still says {system}. Both answers are kept side by side.
        Yours changes nothing in the backtest.
      </p>
      <Button variant="outline" className="mt-3" onClick={onRemove}>
        Take my answer back
      </Button>
    </motion.section>
  )
}
