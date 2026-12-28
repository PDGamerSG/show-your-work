import { type KeyboardEvent, useRef, useState } from "react"
import { Part, Section } from "@/components/section"
import { Await } from "@/components/states"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { CURRENCY_NAMES } from "@/lib/day"
import {
  count,
  money,
  monthNames,
  percent,
  plural,
  signedPercent,
} from "@/lib/format"
import {
  ARMS,
  armsAnswer,
  type CalendarFacts,
  calendarTitle,
  currenciesOf,
  findPair,
  heldSentence,
  linkSentence,
  loadCalendar,
  lookedSentence,
  monthName,
  newsAnswer,
  type Pair,
  PERIOD_IN,
  PERIOD_WORDS,
  PERIODS,
  pickedSentences,
  points,
  rangeEnd,
  type Range,
  type RateNews,
  type Seasons,
  seasonsAnswer,
  standsOut,
  type Turn,
  turnAnswer,
  turnTradeAnswer,
  windowsOf,
} from "@/lib/lab-calendar"
import type { Period } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"

export function Calendar() {
  const data = useData("lab/calendar", loadCalendar)
  const facts = data.status === "ready" ? data.data : null
  return (
    <Section
      id="calendar"
      lines={[3, 2]}
      title={facts ? calendarTitle(facts) : "Does the calendar help?"}
      intro={
        <p>
          Some people trade by the calendar. We tested three such ideas on our
          nine currencies: strong months, the turn of the month, and the days
          after a central bank changes its interest rate.
        </p>
      }
      notes={
        facts
          ? [
              ["Currencies", count(currenciesOf(facts.seasons).length)],
              ["Month pairs tried", count(facts.seasons.looks)],
              ["Looked at after the result", "Yes"],
            ]
          : []
      }
    >
      <Await from={data} what="the calendar tests" height={[4757, 3377]}>
        {(d) => <Answers d={d} />}
      </Await>
    </Section>
  )
}

function Answers({ d }: { d: CalendarFacts }) {
  return (
    <>
      <Part title="Press the strongest month" className="mt-0">
        <Months s={d.seasons} />
      </Part>
      <Part title="The turn of the month">
        <TurnOfMonth t={d.turn} />
      </Part>
      <Part title="After a central bank changes its rate">
        <News n={d.news} />
        <p className="mt-6 max-w-[42rem] text-base leading-6 text-muted-foreground">
          {d.label} We had used all these years before, so nothing here proves
          an edge.
        </p>
      </Part>
    </>
  )
}

// Seasons.

const ARROWS: Record<string, [down: number, right: number]> = {
  ArrowDown: [1, 0],
  ArrowUp: [-1, 0],
  ArrowRight: [0, 1],
  ArrowLeft: [0, -1],
}

function Months({ s }: { s: Seasons }) {
  const [picked, setPicked] = useState<Pair | null>(null)
  const strongest = findPair(s, s.strongest.currency, s.strongest.month)
  return (
    <>
      <p className="max-w-[42rem]">
        The grid shows how much each currency moved against the dollar in each
        month, on average over the practice years. Plus is a rise and minus is a
        fall. Press the strongest one and see what it did later.
      </p>
      <Button
        variant="outline"
        className="mt-3 mb-4"
        onClick={() => strongest && setPicked(strongest)}
      >
        Show me the strongest
      </Button>
      <Grid s={s} picked={picked} pick={setPicked} />
      <p className="mt-2 max-w-[42rem] text-base leading-6 text-muted-foreground">
        Practice years, in percent. A white frame marks a pair that stood out on
        its own: luck alone gives an average that clear in fewer than 5% of
        tries.
      </p>
      {/* The room is kept from the first pick on, so a later pick moves nothing below. */}
      <div
        role="status"
        className={cn("mt-4 max-w-[42rem]", picked && "min-h-80 sm:min-h-41")}
      >
        {picked ? (
          <>
            <p>
              <strong>{pickedSentences(s, picked)[0]}</strong>{" "}
              {pickedSentences(s, picked).slice(1).join(" ")}
            </p>
            <p className="mt-2 text-muted-foreground">
              {lookedSentence(s, picked)}
            </p>
          </>
        ) : (
          <p className="text-muted-foreground">Nothing is picked yet.</p>
        )}
      </div>
      {seasonsAnswer(s).map((sentence) => (
        <p key={sentence} className="mt-3 max-w-[42rem]">
          {sentence}
        </p>
      ))}
      <p className="mt-3 max-w-[42rem]">{linkSentence(s)}</p>
    </>
  )
}

/** Twelve months by nine currencies. One stop for the Tab key, then the arrow keys. */
function Grid({
  s,
  picked,
  pick,
}: {
  s: Seasons
  picked: Pair | null
  pick: (pair: Pair) => void
}) {
  const currencies = currenciesOf(s)
  const table = useRef<HTMLTableElement>(null)
  const [stop, setStop] = useState<[row: number, column: number]>([0, 0])
  const largest = Math.max(
    ...s.cells.map((cell) => Math.abs(cell.development.average))
  )

  const onKeyDown = (event: KeyboardEvent) => {
    const step = ARROWS[event.key]
    if (!step) return
    event.preventDefault()
    const row = Math.min(Math.max(stop[0] + step[0], 0), monthNames.length - 1)
    const column = Math.min(
      Math.max(stop[1] + step[1], 0),
      currencies.length - 1
    )
    setStop([row, column])
    table.current
      ?.querySelector<HTMLButtonElement>(`[data-at="${row}-${column}"]`)
      ?.focus()
  }

  return (
    <table
      ref={table}
      role="grid"
      aria-label="Average move in practice by month and currency, in percent"
      onKeyDown={onKeyDown}
      className="w-full max-w-3xl table-fixed border-separate border-spacing-px text-sm"
    >
      <thead>
        <tr>
          <th scope="col" className="w-7 sm:w-14">
            <span className="sr-only">Month</span>
          </th>
          {currencies.map((code) => (
            <th
              key={code}
              scope="col"
              abbr={CURRENCY_NAMES[code]}
              className="pb-1 text-center font-medium text-muted-foreground"
            >
              {code}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {monthNames.map((name, row) => (
          <tr key={name}>
            <th
              scope="row"
              className="text-left font-medium text-muted-foreground"
            >
              {name}
            </th>
            {currencies.map((code, column) => {
              const pair = findPair(s, code, row + 1)
              if (!pair) return <td key={code} />
              const { average } = pair.development
              const share = Math.round((38 * Math.abs(average)) / largest)
              const yours = pair === picked
              return (
                <td key={code} className="p-0" aria-selected={yours}>
                  <button
                    type="button"
                    data-at={`${row}-${column}`}
                    tabIndex={stop[0] === row && stop[1] === column ? 0 : -1}
                    aria-label={`${CURRENCY_NAMES[code] ?? code}, ${monthName(row + 1)}, ${signedPercent(average)}${standsOut(pair.development) ? ", stood out" : ""}`}
                    aria-pressed={yours}
                    onClick={() => {
                      setStop([row, column])
                      pick(pair)
                    }}
                    style={{
                      backgroundColor: `color-mix(in srgb, var(${average < 0 ? "--against" : "--for"}) ${share}%, transparent)`,
                    }}
                    className={cn(
                      "h-10 w-full cursor-pointer rounded-sm text-center text-sm whitespace-nowrap -outline-offset-2 hover:outline-2 hover:outline-pencil focus-visible:outline-3 focus-visible:outline-ring",
                      standsOut(pair.development) &&
                        "outline-2 outline-foreground hover:outline-foreground",
                      yours &&
                        "font-bold outline-3 outline-pen hover:outline-pen"
                    )}
                  >
                    {points(average)}
                  </button>
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

// Tables with one column for each period.

const HEAD = "h-auto px-1 text-right leading-tight whitespace-normal sm:px-3"
const ROW =
  "h-auto py-2 pr-1 pl-0 align-top text-base leading-6 font-normal whitespace-normal"
const CELL = "px-1 py-2 text-right leading-6 last:pr-0 sm:px-3"

/** A likely range, in small text under its average. */
function Likely({ range, digits = 2 }: { range: Range; digits?: number }) {
  return (
    <span className="block text-sm leading-5 whitespace-normal text-muted-foreground">
      {rangeEnd(range.low, digits)} to {rangeEnd(range.high, digits)}
    </span>
  )
}

function TwoColumns({
  caption,
  first,
  heads,
  rows,
}: {
  caption: string
  first: string
  heads: string[]
  rows: { name: string; cells: React.ReactNode[] }[]
}) {
  return (
    <Table className="mt-4 max-w-3xl table-fixed">
      <caption className="sr-only">{caption}</caption>
      <TableHeader>
        <TableRow className="border-foreground/40">
          <TableHead className="h-auto w-[34%] pr-1 pl-0 leading-tight whitespace-normal">
            {first}
          </TableHead>
          {heads.map((head) => (
            <TableHead key={head} className={cn(HEAD, "last:pr-0")}>
              {head}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(({ name, cells }) => (
          <TableRow key={name}>
            <TableHead scope="row" className={ROW}>
              {name}
            </TableHead>
            {cells.map((cell, i) => (
              <TableCell key={heads[i]} className={CELL}>
                {cell}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

const HEADS = PERIODS.map((period) => PERIOD_WORDS[period])

function TurnOfMonth({ t }: { t: Turn }) {
  const each = (cell: (facts: Turn[Period]) => React.ReactNode) =>
    PERIODS.map((period) => cell(t[period]))
  return (
    <>
      <p className="max-w-[42rem]">
        In many share markets, prices rise most around the start of a month. We
        looked for this in an equal basket of all nine currencies. The turn is
        the last fixing of a month and the first {count(t.first_days)} of the
        next one. <strong>{turnAnswer(t)}</strong>
      </p>
      <TwoColumns
        caption="Average daily move of the basket"
        first="Average move a day"
        heads={HEADS}
        rows={[
          { name: "At the turn", cells: each((f) => signedPercent(f.turn, 3)) },
          {
            name: "On other days",
            cells: each((f) => signedPercent(f.other, 3)),
          },
          {
            name: "Difference and likely range",
            cells: each((f) => (
              <>
                {signedPercent(f.gap, 3)}
                <Likely range={f} digits={3} />
              </>
            )),
          },
        ]}
      />
      <p className="mt-6 max-w-[42rem]">
        <strong>{turnTradeAnswer(t)}</strong> The central bank that sets the
        fixings publishes its closing days ahead, so we know which fixing is the
        last of a month. Our engine fills an order one fixing after the
        decision. So we decide to buy two fixings before the last one and own
        the basket from the next fixing. We decide to sell at the second fixing
        of the new month and are out at the third.
      </p>
      <TwoColumns
        caption="Holding the currencies only at the turn of the month"
        first="Only at the turn"
        heads={HEADS}
        rows={[
          {
            name: "Total return after costs",
            cells: each((f) => signedPercent(f.trade.total_return)),
          },
          { name: "Trades", cells: each((f) => count(f.trade.trades)) },
          { name: "Costs", cells: each((f) => money(f.trade.costs)) },
          {
            name: "Equal basket, a year before costs",
            cells: each((f) => signedPercent(f.basket.yearly_before_costs, 2)),
          },
          {
            name: "Equal basket, a year after costs",
            cells: each((f) => (
              <>
                {signedPercent(f.basket.yearly, 2)}
                <Likely range={f.basket} />
              </>
            )),
          },
        ]}
      />
      <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
        The first three rows use our engine, with our bet sizes and limits.{" "}
        {heldSentence(t)} The last two rows put one ninth of the money in each
        currency instead, with the same costs and no limits.
      </p>
    </>
  )
}

function News({ n }: { n: RateNews }) {
  const [period, setPeriod] = useState<Period>("final")
  const { rise, cut } = n[period]
  return (
    <>
      <p className="max-w-[42rem]">
        A rise here means that a currency's rate went up compared with the
        dollar rate. A change of the dollar rate therefore counts for all the
        currencies at once. <strong>{newsAnswer(n)}</strong>
      </p>
      <p id="calendar-years" className="mt-5 font-bold">
        Years
      </p>
      <ToggleGroup
        variant="outline"
        aria-labelledby="calendar-years"
        value={[period]}
        onValueChange={([value]) => value && setPeriod(value as Period)}
        className="mt-2"
      >
        {PERIODS.map((value) => (
          <ToggleGroupItem key={value} value={value}>
            {PERIOD_WORDS[value]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <TwoColumns
        caption={`Average move against the dollar around a rate change, ${PERIOD_IN[period]}`}
        first="Average move and likely range, in %"
        heads={[
          `${plural(rise.events, "rise")} on ${count(rise.days)} days`,
          `${plural(cut.events, "cut")} on ${count(cut.days)} days`,
        ]}
        rows={windowsOf(n).map(({ key, name }) => ({
          name,
          cells: [rise, cut].map(({ moves }) => (
            <>
              {points(moves[key].average, 2)}
              <Likely range={moves[key]} />
            </>
          )),
        }))}
      />
      <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
        Our file shows a new rate at the first fixing after the day it starts.
        Banks announce it earlier, sometimes by a week. So the first reaction is
        in the {n.before} fixings before, not on the day we see it. The file
        also holds only the rate itself and not what the market expected. A rise
        that everyone expected counts here like a real surprise.
      </p>

      <h4 className="mt-8 font-bold">Should our system wait after the news?</h4>
      <p className="mt-2 max-w-[42rem]">
        We traded our own votes again in two ways. The first orders no new
        position in a currency for {count(n.wait)} fixings, counting the one
        where we see that its rate or the dollar rate changed. An order from the
        day before still goes through. The second also closes the position it
        has. <strong>{armsAnswer(n)}</strong>
      </p>
      <TwoColumns
        caption="Our system and the two versions that wait"
        first="Total return after costs"
        heads={HEADS}
        rows={ARMS.map(([arm, name]) => ({
          name,
          cells: PERIODS.map((p) => {
            const facts = n[p].arms[arm]
            return (
              <>
                {signedPercent(facts.total_return)}
                {"difference" in facts && (
                  <span className="block text-sm leading-5 text-muted-foreground">
                    {signedPercent(facts.difference.yearly, 2)} a year against
                    ours
                    <Likely range={facts.difference} />
                  </span>
                )}
              </>
            )
          }),
        }))}
      />
      <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
        The small rows show the difference a year and its likely range. The
        waiting days are {percent(n.final.quiet_share, 0)} of all days in the
        final test, and our system opened{" "}
        {plural(n.final.opened_on_quiet_days, "trade")} on them.
      </p>
    </>
  )
}
