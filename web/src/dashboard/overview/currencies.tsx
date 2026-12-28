import { memo } from "react"
import { actionColour, VoteShape } from "@/components/marks"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { CURRENCY_NAMES, FACTORS, voteWord } from "@/lib/day"
import { percent, signedMoney, signedPercent } from "@/lib/format"
import { cn } from "@/lib/utils"
import { lineOn, type Book, type Line } from "./board"
import { useNow, type Clock } from "./clock"
import { sideWord, signedVote } from "./words"

const cell = "px-2 py-0 whitespace-nowrap align-middle"
const number = `${cell} text-right`
const NONE = <span className="text-muted-foreground">–</span>

const Vote = memo(function Vote({ value }: { value: number | undefined }) {
  return (
    <TableCell className={`${cell} text-center`}>
      {value === undefined ? (
        NONE
      ) : (
        <span className={cn("inline-flex align-middle", actionColour(value))}>
          <VoteShape value={value} className="size-3.5" />
          <span className="sr-only">{voteWord(value)}</span>
        </span>
      )}
    </TableCell>
  )
})

type RowProps = Omit<Line, "votes"> & {
  votes: string
  picked: boolean
  onPick: (currency: string) => void
}

/** Every prop is a plain value, so a row whose numbers stay the same is not drawn again. */
const Row = memo(function Row({
  currency,
  move,
  votes,
  net,
  action,
  plan,
  held,
  gain,
  stop,
  picked,
  onPick,
}: RowProps) {
  const own = votes ? votes.split(",").map(Number) : []
  return (
    <TableRow
      className="h-11 cursor-pointer hover:bg-raised has-aria-expanded:bg-transparent has-[[aria-expanded=true]]:bg-raised sm:h-10"
      onClick={() => onPick(currency)}
    >
      <TableHead
        scope="row"
        className={cn(
          "sticky left-0 z-10 bg-panel p-0 align-middle text-foreground",
          picked && "bg-raised shadow-[inset_3px_0_0_var(--pen)]"
        )}
      >
        <button
          type="button"
          aria-expanded={picked}
          aria-controls="reason"
          aria-label={`${CURRENCY_NAMES[currency]}: read the reason`}
          className="flex h-11 w-full cursor-pointer items-center gap-2 rounded-sm px-4 text-left text-base outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:h-10 sm:pl-5"
          onClick={(event) => {
            event.stopPropagation()
            onPick(currency)
          }}
        >
          <span className="font-semibold">{currency}</span>
          <span className="hidden font-normal text-muted-foreground roomy:inline">
            {CURRENCY_NAMES[currency]}
          </span>
        </button>
      </TableHead>
      <TableCell className={cell}>
        {own.length === 0 ? (
          NONE
        ) : (
          <span className="inline-flex min-w-34 items-center gap-1.5 align-middle">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 font-semibold",
                actionColour(action)
              )}
            >
              <VoteShape value={action} className="size-3.5" />
              {sideWord(action)}
            </span>
            <span className="text-sm text-muted-foreground">{plan}</span>
          </span>
        )}
      </TableCell>
      <TableCell className={number}>
        {held === null ? NONE : signedPercent(held)}
      </TableCell>
      <TableCell
        className={cn(number, "font-medium", gain && actionColour(gain))}
      >
        {gain === null ? NONE : signedMoney(gain)}
      </TableCell>
      <TableCell className={number}>
        {stop === null ? NONE : stop <= 0 ? "reached" : percent(stop)}
      </TableCell>
      <TableCell className={number}>{signedPercent(move, 2)}</TableCell>
      <TableCell className={`${number} font-semibold`}>
        {own.length === 0 ? NONE : signedVote(net)}
      </TableCell>
      {FACTORS.map((factor, i) => (
        <Vote key={factor.id} value={own[i]} />
      ))}
    </TableRow>
  )
})

const HEADS = [
  ["Action", "left"],
  ["Position", "right"],
  ["Gain so far", "right"],
  ["To its stop", "right"],
  ["Price today", "right"],
  ["Net vote", "right"],
] as const

export function Currencies({
  book,
  clock,
  picked,
  onPick,
}: {
  book: Book
  clock: Clock
  picked: string | null
  onPick: (currency: string) => void
}) {
  const { row } = useNow(clock)
  return (
    <div
      role="region"
      aria-label="Nine currencies. This table can scroll sideways."
      tabIndex={0}
      className="-mx-4 overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:-mx-5 [&>[data-slot=table-container]]:overflow-visible"
    >
      <Table className="min-w-190">
        <TableHeader>
          <TableRow>
            <TableHead className="sticky left-0 z-10 bg-panel px-4 sm:pl-5">
              <span className="sr-only">Currency</span>
            </TableHead>
            {HEADS.map(([name, side]) => (
              <TableHead
                key={name}
                className={cn(
                  "px-2 whitespace-nowrap",
                  side === "right" && "text-right"
                )}
              >
                {name}
              </TableHead>
            ))}
            {FACTORS.map((factor) => (
              <TableHead key={factor.id} className="px-2 text-center">
                {factor.name}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {book.currencies.map((currency, j) => {
            const line = lineOn(book, j, row)
            return (
              <Row
                key={currency}
                {...line}
                votes={line.votes.join()}
                picked={picked === currency}
                onPick={onPick}
              />
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
