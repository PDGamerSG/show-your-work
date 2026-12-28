import { Part } from "@/components/section"
import { Await, Nothing } from "@/components/states"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { backersAnswer, backersHeading } from "@/lib/backers"
import { load } from "@/lib/data"
import { FACTORS } from "@/lib/day"
import { count, percent } from "@/lib/format"
import type { Period } from "@/lib/types"
import { useData } from "@/lib/use-data"

const COLUMNS = [
  ["had_view", "Had a view"],
  ["backed", "Backed it"],
  ["needed", "Was needed"],
  ["against", "Voted against"],
] as const

/** For each factor, how often it voted for the trades that were opened. */
export function Backers({ period }: { period: Period }) {
  const data = useData(`backers/${period}`, () => load.backers(period))
  return (
    <Part
      title={
        data.status === "ready"
          ? backersHeading(data.data)
          : "Who made the trades?"
      }
    >
      <Await from={data} what="who made the trades" height={[620, 420]}>
        {(b) =>
          b.trades === 0 ? (
            <Nothing title="No trades to count">
              No trade was opened in this period.
            </Nothing>
          ) : (
            <>
              <p className="max-w-[42rem]">{backersAnswer(b)}</p>
              <Table className="mt-4 max-w-3xl">
                <caption className="sr-only">
                  How each factor voted on the {count(b.trades)} trades, on the
                  day each was decided
                </caption>
                <TableHeader>
                  <TableRow className="border-foreground/40">
                    <TableHead className="h-auto py-2 pr-1 pl-0 align-bottom leading-tight">
                      Factor
                    </TableHead>
                    {COLUMNS.map(([id, name]) => (
                      <TableHead
                        key={id}
                        className="h-auto px-1 py-2 text-right align-bottom leading-tight whitespace-normal last:pr-0"
                      >
                        {name}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {b.rows.map((row) => (
                    <TableRow key={row.factor}>
                      <TableHead
                        scope="row"
                        className="h-auto py-2 pr-1 pl-0 align-top leading-6 font-bold"
                      >
                        {FACTORS.find((f) => f.id === row.factor)?.name}
                      </TableHead>
                      {COLUMNS.map(([id]) => (
                        <TableCell
                          key={id}
                          className="px-1 py-2 text-right font-mono leading-6 last:pr-0"
                        >
                          {count(row[id])}
                          <span className="block text-muted-foreground">
                            {percent(row[id] / b.trades, 0)}
                          </span>
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
                Was needed: without that vote, the trade would not have opened
                that day. This looks at one day and does not replay the account.
                Two factors can both be needed, so the columns do not add up.{" "}
                {b.label}
              </p>
            </>
          )
        }
      </Await>
    </Part>
  )
}
