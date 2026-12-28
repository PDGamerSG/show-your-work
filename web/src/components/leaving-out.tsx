import { useState } from "react"
import { Diamond, Square } from "@/components/marks"
import { Part, Section } from "@/components/section"
import { Await, Nothing } from "@/components/states"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { load } from "@/lib/data"
import { CURRENCY_NAMES } from "@/lib/day"
import { count, signedPercent } from "@/lib/format"
import {
  currencySentence,
  fromTo,
  leavingTitle,
  tradesAnswer,
  yearsAnswer,
  yearSentence,
} from "@/lib/leaving-out"
import type { LeavingOut as Facts, Period } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"

export function LeavingOut({ period }: { period: Period }) {
  const data = useData(`leaving-out/${period}`, () => load.leavingOut(period))
  const facts = data.status === "ready" ? data.data : null
  return (
    <Section
      id="leaving-out"
      lines={[2, 1]}
      title={facts ? leavingTitle(facts) : "Does it hang on one thing?"}
      intro={
        <p>
          One lucky currency or one good year can make a whole result. So we
          took each one away in turn. The lists show every answer, because
          showing only the kindest one would mislead you.
        </p>
      }
      notes={
        facts
          ? [
              ["Currencies", count(facts.currencies.length)],
              ["Years", count(facts.years.length)],
              ["Looked at after the result", "Yes"],
            ]
          : []
      }
    >
      <Await from={data} what="what is left" height={[2510, 1776]}>
        {(d) =>
          d.trades.count === 0 ? (
            <Nothing title="Nothing to leave out">
              No trade was opened in this period.
            </Nothing>
          ) : (
            // A new period starts with nothing left out.
            <Answers key={period} d={d} period={period} />
          )
        }
      </Await>
    </Section>
  )
}

function Answers({ d, period }: { d: Facts; period: Period }) {
  const overlap = period === "final" && d.years.some((row) => row.year === 2017)
  return (
    <>
      <Part title="Without one currency" className="mt-0">
        <p className="max-w-[42rem]">
          We traded the whole period again without that currency's votes. The
          total return was {fromTo(d.currencies.map((r) => r.total_return))},
          whichever one was missing.
        </p>
        <TakeAway
          what="currency"
          measure="Total return"
          digits={1}
          whole={{ value: d.whole.total_return }}
          rows={d.currencies.map((r) => ({
            id: r.currency,
            name: CURRENCY_NAMES[r.currency] ?? r.currency,
            value: r.total_return,
          }))}
          say={(picked) => currencySentence(d, picked)}
        />
      </Part>

      <Part title="Without one year">
        {overlap && (
          <p className="mb-4 max-w-[42rem] border-l-2 border-series pl-4">
            <strong>Why 2017 matters.</strong> Before we froze this system, a
            separate dollar-yen experiment had used data through 2017.{" "}
            {yearSentence(d, "2017")} We checked this after seeing the result.
            Removing one year of returns leaves the original positions in place.
            It cannot give us a fresh test.
          </p>
        )}
        <p className="max-w-[42rem]">
          Here we cut that year out of the daily returns and trade nothing
          again. The yearly average left is{" "}
          {fromTo(
            d.years.map((r) => r.yearly),
            2
          )}
          . <strong>{yearsAnswer(d)}</strong>
        </p>
        <TakeAway
          what="year"
          measure="Yearly average"
          digits={2}
          whole={{ ...d.whole, value: d.whole.yearly }}
          rows={d.years.map((r) => ({
            ...r,
            id: String(r.year),
            value: r.yearly,
          }))}
          say={(picked) => yearSentence(d, picked)}
        />
      </Part>

      <Part title="Does it hang on a few trades?">
        {tradesAnswer(d).map((sentences) => (
          <p key={sentences} className="mt-3 max-w-[42rem] first:mt-0">
            {sentences}
          </p>
        ))}
        <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
          This only adds up the trades that were made. It does not trade the
          period again. {d.label}
        </p>
      </Part>
    </>
  )
}

interface Left {
  value: number
  low?: number
  high?: number
}

const NOTHING = "none"

/** Pick one thing to leave out. The list below always shows them all. */
function TakeAway({
  what,
  measure,
  digits,
  whole,
  rows,
  say,
}: {
  what: "currency" | "year"
  measure: string
  digits: number
  whole: Left
  rows: ({ id: string; name?: string } & Left)[]
  say: (picked: string | null) => string
}) {
  const [picked, setPicked] = useState(NOTHING)
  const all = [{ id: NOTHING, name: "Nothing", ...whole }, ...rows]
  const ends = [0, ...all.flatMap((r) => [r.value, r.low ?? 0, r.high ?? 0])]
  const low = Math.min(...ends)
  const span = Math.max(...ends) - low || 1
  // The ends keep a little room, so that no mark is cut in half.
  const at = (x: number) => `${4 + (92 * (x - low)) / span}%`
  const ranges = whole.low !== undefined

  return (
    <div className="max-w-3xl">
      <p id={`leave-${what}`} className="mt-5 font-bold">
        Leave out one {what}
      </p>
      <ToggleGroup
        variant="outline"
        aria-labelledby={`leave-${what}`}
        value={[picked]}
        onValueChange={(value) => value[0] && setPicked(value[0])}
        className="mt-2 grid w-full grid-cols-5 sm:flex sm:flex-wrap"
      >
        {all.map((row) => (
          <ToggleGroupItem
            key={row.id}
            value={row.id}
            aria-label={row.name}
            className="px-1 sm:px-3"
          >
            {row.id === NOTHING ? "None" : row.id}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <p role="status" className="mt-4 min-h-14 max-w-[42rem] sm:min-h-7">
        {say(picked === NOTHING ? null : picked)}
      </p>

      <Table className="mt-4 table-fixed">
        <caption className="sr-only">
          {measure} with each {what} left out
        </caption>
        <TableHeader>
          <TableRow className="border-foreground/40">
            <TableHead
              className={cn(
                "h-auto pr-1 pl-0 leading-tight",
                what === "currency" ? "w-20 sm:w-52" : "w-16 sm:w-28"
              )}
            >
              Left out
            </TableHead>
            <TableHead aria-hidden="true" className="relative p-0">
              <span
                className="absolute bottom-2 -translate-x-1/2 text-sm leading-none"
                style={{ left: at(0) }}
              >
                0%
              </span>
            </TableHead>
            <TableHead
              className={cn(
                "h-auto pr-0 pl-1 text-right leading-tight whitespace-normal",
                ranges ? "w-32 sm:w-64" : "w-20 sm:w-28"
              )}
            >
              {measure}
              {ranges && (
                <span className="block font-normal">and likely range</span>
              )}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {all.map((row) => {
            const yours = row.id === picked && row.id !== NOTHING
            return (
              <TableRow key={row.id}>
                <TableHead
                  scope="row"
                  className={cn(
                    "h-auto py-1.5 pr-1 pl-0 align-middle leading-6 whitespace-normal",
                    yours && "font-bold"
                  )}
                >
                  {row.id === NOTHING ? "Nothing" : row.id}
                  {what === "currency" && row.id !== NOTHING && (
                    <span className="hidden font-normal sm:inline">
                      {" "}
                      {row.name}
                    </span>
                  )}
                  {yours && <span className="sr-only">, your pick</span>}
                </TableHead>
                <TableCell aria-hidden="true" className="relative p-0">
                  <span
                    className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-foreground"
                    style={{ left: at(0) }}
                  />
                  <span
                    className="absolute inset-y-0 border-l-2 border-dashed border-noview"
                    style={{ left: at(whole.value) }}
                  />
                  {row.low !== undefined && row.high !== undefined && (
                    <span
                      className="absolute top-1/2 h-1.5 -translate-y-1/2 bg-noview"
                      style={{
                        left: at(row.low),
                        right: `calc(100% - ${at(row.high)})`,
                      }}
                    />
                  )}
                  <svg
                    viewBox="0 0 24 24"
                    className="absolute top-1/2 size-6 -translate-1/2"
                    style={{ left: at(row.value) }}
                  >
                    {yours ? (
                      <Diamond cx={12} cy={12} />
                    ) : (
                      <Square cx={12} cy={12} />
                    )}
                  </svg>
                </TableCell>
                <TableCell
                  className={cn(
                    "py-1.5 pr-0 pl-1 text-right align-middle font-mono leading-6",
                    yours && "font-bold"
                  )}
                >
                  {signedPercent(row.value, digits)}
                  {row.low !== undefined && (
                    <span className="block text-sm leading-5 font-normal whitespace-nowrap text-muted-foreground sm:ml-3 sm:inline sm:text-base">
                      {signedPercent(row.low, 1)} to{" "}
                      {signedPercent(row.high, 1)}
                    </span>
                  )}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
      <p className="mt-2 text-base leading-6 text-muted-foreground">
        The dashed line is the result with nothing left out.
        {ranges &&
          " Each bar is the range that holds 95% of the averages when we redraw the days."}
      </p>
    </div>
  )
}
