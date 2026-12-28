import { memo } from "react"
import { actionColour } from "@/components/marks"
import { count, money, monthNames, percent, signedPercent } from "@/lib/format"
import { cn } from "@/lib/utils"
import { yearOn, type Book } from "./board"
import { useNow, type Clock } from "./clock"

const Month = memo(function Month({
  name,
  value,
  finished,
  hit,
}: {
  name: string
  value?: number
  finished?: boolean
  hit?: boolean
}) {
  return (
    <li
      className={cn(
        "border-t-2 pt-0.5 leading-5",
        hit && finished ? "border-for" : "border-border"
      )}
    >
      <span className="block text-muted-foreground">{name}</span>
      {value === undefined ? (
        <span className="text-muted-foreground">–</span>
      ) : (
        <span className={cn("block", !finished && "text-muted-foreground")}>
          {signedPercent(value, 1)}
          {!finished && <span className="sr-only"> so far</span>}
          {hit && finished && <span className="sr-only"> reached it</span>}
        </span>
      )}
    </li>
  )
})

export function Year({ book, clock }: { book: Book; clock: Clock }) {
  const { row } = useNow(clock)
  const y = yearOn(book, row)
  const finished = y.months.filter((m) => m.finished)
  const facts: [string, React.ReactNode][] = [
    [
      "Return",
      <span key="r" className={actionColour(y.value)}>
        {signedPercent(y.value)}
      </span>,
    ],
    ["Trading costs", money(y.costs)],
    [
      `Months that made ${percent(book.target, 2)}`,
      `${count(finished.filter((m) => m.hit).length)} of ${count(finished.length)}`,
    ],
    ["Closed with a gain", `${count(y.wins)} of ${count(y.closed)}`],
  ]
  return (
    <>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5">
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt className="text-sm leading-5 text-muted-foreground">{name}</dt>
            <dd className="text-lg leading-6 font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <ol
        aria-label={`The months of ${y.year}`}
        className="mt-3 grid grid-cols-6 gap-x-1.5 gap-y-2 text-sm"
      >
        {monthNames.map((name, i) => (
          <Month
            key={name}
            name={name}
            {...y.months.find((m) => Number(m.month.slice(5)) === i + 1)}
          />
        ))}
      </ol>
    </>
  )
}
