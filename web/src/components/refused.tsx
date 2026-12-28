import {
  PassMark,
  VoteShape,
  actionColour,
  actionValue,
} from "@/components/marks"
import { Nothing } from "@/components/states"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { CURRENCY_NAMES, isFlat } from "@/lib/day"
import { count, date, plural, signedPercent } from "@/lib/format"
import type { Period, Refused, RefusedRun } from "@/lib/types"
import { dayHash } from "@/lib/use-day-link"

const SHOWN = 6

const REASONS: Record<RefusedRun["reason"], string> = {
  NO_ROOM: "Too little room",
  COOLING_OFF: "Waiting after a stop",
}

/** "On 26 Apr 2018", or "9 May to 12 May 2017". The year is said once if it is the same. */
function when({ first, last }: RefusedRun) {
  if (first === last) return `On ${date(first)}`
  const sameYear = first.slice(0, 4) === last.slice(0, 4)
  const start = sameYear ? date(first).slice(0, -5) : date(first)
  return `${start} to ${date(last)}`
}

/** Did the price then move the way we voted? Null if it hardly moved, or is not known. */
function votedWay(run: RefusedRun): boolean | null {
  if (run.next_20 === null || isFlat(run.next_20)) return null
  return run.next_20 > 0 === (run.side === "BUY")
}

export function RefusedTrades({
  data,
  period,
}: {
  data: Refused
  period: Period
}) {
  const { runs, ahead } = data
  if (!runs.length)
    return (
      <Nothing title="Nothing was refused">
        No risk rule refused an order in this period.
      </Nothing>
    )
  const same = runs.filter((run) => votedWay(run) === true).length
  const other = runs.filter((run) => votedWay(run) === false).length
  const unknown = runs.filter((run) => run.next_20 === null).length
  const flat = runs.length - same - other - unknown
  return (
    <div className="max-w-3xl">
      <p className="max-w-[42rem]">
        Our rules refused{" "}
        <strong>{plural(data.no_room + data.cooling_off, "order")}</strong>. For{" "}
        {count(data.no_room)}, other positions left too little room. The other{" "}
        {count(data.cooling_off)} came during the wait after a stop. We also cut{" "}
        {plural(data.cut_to_fit, "order")} down to fit.
      </p>
      <p className="mt-3 max-w-[42rem]">
        A refused order comes back the next day if the votes still ask for it.
        We count those days as one wish, not as many trades. That makes{" "}
        <strong>{plural(runs.length, "wish", "wishes")}</strong>, listed by
        date.
      </p>
      <Runs
        runs={runs.slice(0, SHOWN)}
        ahead={ahead}
        period={period}
        caption="The first refused wishes"
      />
      {runs.length > SHOWN && (
        <details>
          <summary className="flex min-h-11 w-fit cursor-pointer items-center font-bold underline underline-offset-4">
            Show the other {count(runs.length - SHOWN)}
          </summary>
          <Runs
            runs={runs.slice(SHOWN)}
            ahead={ahead}
            period={period}
            caption="The other refused wishes"
          />
        </details>
      )}
      <p className="mt-4 max-w-[42rem]">
        After {count(same)} of the {plural(runs.length, "wish", "wishes")}, the
        price moved the way we voted. After {count(other)}, it moved the other
        way.
        {flat > 0 && ` After ${count(flat)}, it hardly moved.`}
        {unknown > 0 && ` For ${count(unknown)}, we do not know yet.`} That is
        too few to judge the rules.
      </p>
      <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
        Price moves leave out costs and interest. Wishes close in time share
        part of the same move. Some orders may have been placed later, once the
        rule allowed it. So we do not add up money saved or missed. {data.label}
      </p>
    </div>
  )
}

function Runs({
  runs,
  ahead,
  period,
  caption,
}: {
  runs: RefusedRun[]
  ahead: number
  period: Period
  caption: string
}) {
  return (
    <Table className="mt-4 table-fixed">
      <caption className="sr-only">{caption}</caption>
      <TableHeader>
        <TableRow className="border-foreground/40">
          <TableHead className="w-[4.75rem] pr-1 pl-0 leading-tight sm:w-56">
            We wanted to
          </TableHead>
          <TableHead className="px-2 leading-tight">Refused</TableHead>
          <TableHead className="w-[7.25rem] pr-0 pl-1 leading-tight sm:w-52">
            Price over the next {ahead} trading days
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {runs.map((run) => (
          <Row key={run.first + run.currency} run={run} period={period} />
        ))}
      </TableBody>
    </Table>
  )
}

function Row({ run, period }: { run: RefusedRun; period: Period }) {
  const side = actionValue(run.side)
  const name = CURRENCY_NAMES[run.currency]
  const way = votedWay(run)
  return (
    <TableRow>
      <TableHead
        scope="row"
        className="py-2 pr-1 pl-0 align-top leading-6 whitespace-normal"
      >
        <span className="flex items-center gap-1.5 font-bold">
          <VoteShape value={side} className={actionColour(side)} />
          {side > 0 ? "Buy" : "Sell"}
        </span>
        <span className="sm:hidden" aria-hidden="true">
          {run.currency}
        </span>
        <span className="max-sm:sr-only">{name}</span>
      </TableHead>
      <TableCell className="px-2 py-2 leading-6">
        <a
          href={dayHash(period, { date: run.first, currency: run.currency })}
          className="underline underline-offset-4"
        >
          <span className="sr-only">See the {name}: </span>
          {when(run)}
        </a>
        <span className="block sm:inline">
          <span className="max-sm:hidden">, </span>
          {plural(run.days, "trading day")}
        </span>
        <span className="block text-muted-foreground">
          {REASONS[run.reason]}
        </span>
      </TableCell>
      <TableCell className="py-2 pr-0 pl-1 leading-6">
        {run.next_20 === null ? (
          "Not known: too close to the end"
        ) : (
          <>
            <span className="block tabular-nums">
              {signedPercent(run.next_20)}
            </span>
            <span className="flex items-start gap-1.5">
              <PassMark passed={way} className="mt-0.5" />
              {way === null
                ? "Hardly moved"
                : way
                  ? "The way we voted"
                  : "The other way"}
            </span>
          </>
        )}
      </TableCell>
    </TableRow>
  )
}
