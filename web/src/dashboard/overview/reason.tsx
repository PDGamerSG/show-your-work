import { actionColour, VoteShape } from "@/components/marks"
import { Failed } from "@/components/states"
import { load } from "@/lib/data"
import {
  CURRENCY_NAMES,
  FACTORS,
  gateText,
  splitSentence,
  voteWord,
} from "@/lib/day"
import { percent } from "@/lib/format"
import type { DayDecision, Period } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"
import { LEVELS } from "@/lib/votes"
import { hrefOf, sectionHref } from "../route"
import type { Book } from "./board"
import { useNow, type Clock } from "./clock"

/** Holds its place, so the panels below stay still when a reason comes or goes. */
const box =
  "-mx-4 border-t border-border px-4 pt-3 pb-4 sm:-mx-5 sm:min-h-46 sm:px-5"

export function Reason({
  book,
  clock,
  period,
  currency,
}: {
  book: Book
  clock: Clock
  period: Period
  currency: string | null
}) {
  const { row, playing } = useNow(clock)
  const say = (text: string) => <p className="text-muted-foreground">{text}</p>
  return (
    <div
      id="reason"
      className={cn(box, currency && "pointer-coarse:min-h-108")}
    >
      {currency === null ? (
        <HowToRead />
      ) : row === book.last ? (
        say(
          "The test ended on this day. It closed every position and wrote no new decision."
        )
      ) : playing ? (
        say("Pause to read the reason for this day.")
      ) : (
        <Loaded day={book.dates[row]} period={period} currency={currency} />
      )}
    </div>
  )
}

/** The space before a currency is picked explains the table above it. */
function HowToRead() {
  const { enter_votes } = LEVELS.decision
  return (
    <div className="grid gap-2 text-muted-foreground">
      <p className="text-foreground">
        Press a currency to read the reason and what would change it.
      </p>
      <ul className="flex flex-wrap gap-x-5 text-sm leading-6">
        {[1, -1, 0].map((vote) => (
          <li key={vote} className="flex items-center gap-1.5">
            <VoteShape
              value={vote}
              className={`size-3 ${actionColour(vote)}`}
            />
            {voteWord(vote)}
          </li>
        ))}
      </ul>
      <p className="max-w-[42rem] text-sm leading-5">
        {`Five factors vote. A net vote of +${enter_votes} asks for a buy, and −${enter_votes} asks for a sell. An open position stays while its net vote leans its way, unless the price reaches its stop. The gain so far counts interest and the costs paid until this day.`}
      </p>
    </div>
  )
}

/** One file a year holds the sentences. It is read when somebody asks for the first one. */
function Loaded({
  day,
  period,
  currency,
}: {
  day: string
  period: Period
  currency: string
}) {
  const year = day.slice(0, 4)
  const file = useData(`days/${period}/${year}`, () => load.year(period, year))
  if (file.status === "loading")
    return (
      <p role="status" className="text-muted-foreground">
        Loading the reasons of {year}
      </p>
    )
  if (file.status === "error")
    return <Failed error={file.error} retry={file.retry} />
  const decision = file.data[day]?.currencies.find(
    (d) => d.currency === currency
  )
  if (!decision)
    return (
      <p className="text-muted-foreground">
        The file has no decision for {CURRENCY_NAMES[currency]} on this day.
      </p>
    )
  return <Told day={day} period={period} decision={decision} />
}

function Told({
  day,
  period,
  decision: d,
}: {
  day: string
  period: Period
  decision: DayDecision
}) {
  const { answer, reason } = splitSentence(d.sentence)
  return (
    <div className="grid gap-x-8 gap-y-3 split:grid-cols-2">
      <div>
        <p>
          <strong>{answer}</strong> {reason}
        </p>
        <p className="mt-2">
          <span className="text-muted-foreground">What would change it: </span>
          {d.flip}
        </p>
        <p className="mt-2 text-muted-foreground">
          {d.gate !== "OK" && `${gateText(d.gate, d.order)} `}
          {d.weight !== 0 &&
            `It risks ${percent(d.planned_loss, 2)} of the balance at the stop, and ${percent(d.stress_loss, 2)} in a sudden jump.`}
        </p>
        <p className="mt-1 flex flex-wrap gap-x-5 pointer-coarse:[&_a]:inline-flex pointer-coarse:[&_a]:min-h-10 pointer-coarse:[&_a]:items-center">
          <a href={sectionHref(`day=${day}-${d.currency}&period=${period}`)}>
            Open this decision
          </a>
          <a href={hrefOf("trades", period, { currency: d.currency })}>
            Every {d.currency} trade
          </a>
        </p>
      </div>
      <ul className="text-sm leading-6">
        {FACTORS.map((factor, i) => (
          <li
            key={factor.id}
            className="grid grid-cols-[3.5rem_5rem_1fr] items-start"
          >
            <span className="font-medium">{factor.name}</span>
            <span
              className={`flex items-center gap-1.5 ${actionColour(d.votes[i])}`}
            >
              <VoteShape value={d.votes[i]} className="size-3" />
              {voteWord(d.votes[i])}
            </span>
            <span className="text-muted-foreground">{d.readings[i]}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
