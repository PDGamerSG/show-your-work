import { Fragment } from "react"
import { actionColour, actionValue, VoteShape } from "@/components/marks"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  changedAnswers,
  CURRENCY_NAMES,
  dayTotals,
  FACTORS,
  gateText,
  voteWord,
} from "@/lib/day"
import { date, percent } from "@/lib/format"
import type { DayDecision } from "@/lib/types"
import { cn } from "@/lib/utils"

export function DaySheet({
  rows,
  selected,
  onPick,
  before,
  previous,
}: {
  rows: DayDecision[]
  selected: string
  onPick: (currency: string) => void
  before?: DayDecision[]
  previous?: string
}) {
  const { planned, jump } = dayTotals(rows)
  const changed = before && changedAnswers(rows, before)
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-base">
        <p className="font-bold">Pick a row to see the decision below.</p>
        <ul aria-label="Votes" className="flex gap-4">
          {[1, -1, 0].map((vote) => (
            <li
              key={vote}
              className={cn("flex items-center gap-1", actionColour(vote))}
            >
              <VoteShape value={vote} /> {voteWord(vote)}
            </li>
          ))}
        </ul>
      </div>
      <Table
        aria-label="Recorded votes and orders"
        className="border-y border-foreground/40 text-sm leading-tight sm:text-base [&_td]:px-0.5 [&_td]:py-0 [&_td]:align-middle [&_th]:px-0.5"
      >
        <TableHeader>
          <TableRow>
            <TableHead>Code</TableHead>
            {FACTORS.map(({ name }) => (
              <TableHead key={name} className="text-center">
                <span className="inline-block max-sm:rotate-180 max-sm:[writing-mode:vertical-rl]">
                  {name}
                </span>
              </TableHead>
            ))}
            <TableHead>Answer</TableHead>
            <TableHead>Order</TableHead>
            <TableHead className="text-right">Size</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const picked = selected === row.currency
            const refused = row.gate !== "OK" && row.order === "none"
            return (
              <Fragment key={row.currency}>
                <TableRow
                  data-state={picked ? "selected" : undefined}
                  className={cn(
                    "relative cursor-pointer hover:bg-muted/60",
                    refused && "border-0"
                  )}
                >
                  <TableHead scope="row" className="py-0 align-middle">
                    <button
                      type="button"
                      aria-pressed={picked}
                      aria-label={`${CURRENCY_NAMES[row.currency] ?? row.currency}, ${row.action}`}
                      aria-controls="day-detail"
                      className="min-h-11 min-w-11 cursor-pointer text-left font-mono font-bold underline-offset-4 after:absolute after:inset-0 focus-visible:outline-2 focus-visible:-outline-offset-2 aria-pressed:underline aria-pressed:decoration-2"
                      onClick={() => onPick(row.currency)}
                    >
                      {row.currency}
                    </button>
                  </TableHead>
                  {row.votes.map((vote, i) => (
                    <TableCell key={FACTORS[i].id} className="text-center">
                      <VoteShape value={vote} className={actionColour(vote)} />
                      <span className="sr-only">{voteWord(vote)}</span>
                    </TableCell>
                  ))}
                  <TableCell
                    className={cn(
                      "font-bold",
                      actionColour(actionValue(row.action))
                    )}
                  >
                    {row.action}
                  </TableCell>
                  <TableCell className="capitalize">
                    {row.order === "resize" ? "halve" : row.order}
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {row.weight
                      ? percent(Math.abs(row.weight))
                      : percent(row.weight, 0)}
                  </TableCell>
                </TableRow>
                {refused && (
                  <TableRow>
                    <TableCell colSpan={FACTORS.length + 4}>
                      <p className="pb-2 text-base">
                        <strong>{row.currency} refused.</strong>{" "}
                        {gateText(row.gate)}
                      </p>
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            )
          })}
        </TableBody>
      </Table>
      <p className="mt-2 text-base">
        {!previous
          ? "The first day on file."
          : !changed
            ? "No comparison available."
            : changed.length
              ? `Answers changed since ${date(previous)} · ${changed.join(", ")}.`
              : `No answers changed since ${date(previous)}.`}
      </p>
      <dl className="mt-5 grid grid-cols-2 items-end gap-4 border-b border-foreground/30 pb-3">
        <div>
          <dt className="leading-snug">Planned loss if every stop worked</dt>
          <dd className="font-heading text-2xl font-bold">
            {percent(planned, 2)}
          </dd>
        </div>
        <div>
          <dt className="leading-snug">
            Loss if every position jumped against us
          </dt>
          <dd className="font-heading text-2xl font-bold">
            {percent(jump, 2)}
          </dd>
        </div>
      </dl>
      <p className="mt-2 max-w-[44rem] text-base leading-6 text-muted-foreground">
        We used the planned positions and that day’s balance. A stop cannot
        guarantee the price. Day totals and changes · looked at after the
        result.
      </p>
    </>
  )
}
