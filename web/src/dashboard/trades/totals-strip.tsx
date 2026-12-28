import { count, money, percent, signedMoney, signedPercent } from "@/lib/format"
import { cn } from "@/lib/utils"
import { FEW, type Totals } from "./totals"
import { gainColour, luckSentence } from "./words"

const factor = (x: number | null) => (x === null ? "none" : x.toFixed(2))
const orNone = (x: number | null, show: (x: number) => string) =>
  x === null ? "none" : show(x)

const CELLS: {
  name: string
  show: (t: Totals) => string
  /** A second line while no filter is on. */
  note: (t: Totals, start: number) => string
  colour?: (t: Totals) => number | null
}[] = [
  { name: "Trades", show: (t) => count(t.trades), note: () => "all closed" },
  {
    name: "Win rate",
    show: (t) => orNone(t.winRate, percent),
    note: (t) => `${count(t.wins)} won`,
  },
  {
    name: "Total",
    show: (t) => signedMoney(t.total),
    note: (t, start) => `${signedPercent(t.total / start)} of the start`,
    colour: (t) => t.total,
  },
  {
    name: "Average win",
    show: (t) => orNone(t.averageWin, signedMoney),
    note: () => "after costs",
    colour: (t) => t.averageWin,
  },
  {
    name: "Average loss",
    show: (t) => orNone(t.averageLoss, signedMoney),
    note: () => "after costs",
    colour: (t) => t.averageLoss,
  },
  {
    name: "Profit factor",
    show: (t) => factor(t.profitFactor),
    note: () => "won for $1 lost",
  },
  {
    name: "Longest losing run",
    show: (t) => count(t.losingRun),
    note: () => "losses in a row",
  },
  { name: "Costs", show: (t) => money(t.costs), note: () => "of these trades" },
]

/** The same numbers for the matching trades and, under them, for all trades. */
export function TotalsStrip({
  matching,
  all,
  filtered,
  byOutcome,
  start,
}: {
  matching: Totals
  all: Totals
  filtered: boolean
  byOutcome: boolean
  start: number
}) {
  return (
    <>
      <dl
        aria-label={
          filtered ? "Totals of the matching trades" : "Totals of all trades"
        }
        className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-4 roomy:grid-cols-8"
      >
        {CELLS.map(({ name, show, note, colour }) => (
          <div key={name} className="bg-panel px-3 py-2">
            <dt className="text-sm leading-5 text-muted-foreground">{name}</dt>
            <dd
              className={cn(
                "text-xl leading-7 font-semibold",
                colour && gainColour(colour(matching) ?? 0)
              )}
            >
              {show(matching)}
            </dd>
            <dd className="text-sm leading-5 text-muted-foreground">
              {filtered ? `All: ${show(all)}` : note(all, start)}
            </dd>
          </div>
        ))}
      </dl>
      <p
        className={cn(
          "mt-2 min-h-10 max-w-[72rem] text-base leading-5 text-muted-foreground split:min-h-5",
          matching.trades < FEW && "font-semibold text-foreground"
        )}
      >
        {luckSentence(matching.trades, byOutcome)}
      </p>
    </>
  )
}
