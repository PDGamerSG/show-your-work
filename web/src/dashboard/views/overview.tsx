import { useCallback, useEffect, useMemo, useState } from "react"
import { Await } from "@/components/states"
import { load } from "@/lib/data"
import { nearestFixing } from "@/lib/day"
import { date, money, plural } from "@/lib/format"
import { useData } from "@/lib/use-data"
import {
  loadBoard,
  openBook,
  type BoardFile,
  type Book,
} from "../overview/board"
import { Chart } from "../overview/chart"
import { Clock, SPEEDS, useNow, type Speed } from "../overview/clock"
import { DayBar, Travel } from "../overview/controls"
import { Currencies } from "../overview/currencies"
import { Everything } from "../overview/everything"
import { Limits } from "../overview/limits"
import { Log } from "../overview/log"
import { Orders } from "../overview/orders"
import { Panel } from "../overview/panel"
import { Reason } from "../overview/reason"
import { filtered, FILTERS, readFilter } from "../overview/words"
import { Year } from "../overview/year"
import type { ViewProps } from "../views"

export default function Overview(props: ViewProps) {
  const { period } = props
  const file = useData(`lab/board/${period}`, () => loadBoard(period))
  return (
    <>
      <Await from={file} what="every day of the test" height={[2600, 1180]}>
        {(board) => <Desk {...props} board={board} />}
      </Await>
      <Everything period={props.period} />
    </>
  )
}

/** An address may ask for any day. A bad one opens the day we picked. */
function rowOf(book: Book, day: string | null): number {
  const real = day && /^\d{4}-\d{2}-\d{2}$/.test(day) && Date.parse(day)
  if (!real) return book.openOn
  return book.dates.indexOf(nearestFixing(book.dates, day) ?? "")
}

function Desk({
  board,
  period,
  params,
  setParams,
}: ViewProps & { board: BoardFile }) {
  const book = useMemo(() => openBook(board, period), [board, period])
  const asked = params.get("day")
  const [clock] = useState(
    () =>
      new Clock(book.dates, rowOf(book, asked), asked, (day) =>
        setParams({ day })
      )
  )
  useEffect(() => clock.follow(asked, rowOf(book, asked)), [clock, book, asked])
  useEffect(() => clock.dispose, [clock])

  const speed =
    SPEEDS.find((n) => String(n) === params.get("speed")) ?? (20 as Speed)
  useEffect(() => clock.setSpeed(speed), [clock, speed])

  const filter = readFilter(params.get("event"))
  const events = useMemo(
    () => filtered(book.happenings, filter),
    [book, filter]
  )

  const code = params.get("pick")
  const picked = code && book.currencies.includes(code) ? code : null
  const pick = useCallback(
    (currency: string) =>
      setParams({ pick: currency === picked ? null : currency }),
    // `setParams` reads the address again each time, so an older one is as good.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [picked]
  )
  // On a phone the reason opens below the table, out of sight.
  useEffect(() => {
    if (picked)
      document
        .getElementById("reason")
        ?.scrollIntoView?.({ block: "nearest", behavior: "smooth" })
  }, [picked])
  const equity = useData(`equity/${period}`, () => load.equity(period))

  return (
    // One box, so the day bar lets go where the panels of the day end.
    <div>
      <p className="mb-3 max-w-[60rem] text-base leading-5.5 text-muted-foreground">
        The system decides once a day, at one official price called the fixing.
        Practice is the years we built it on. The final test is the years we
        kept closed until the end.
      </p>
      <DayBar book={book} clock={clock} />
      <div className="grid gap-px overflow-hidden rounded-xl border border-border bg-border split:grid-cols-[minmax(0,1fr)_21rem] roomy:grid-cols-[minmax(0,1fr)_25rem]">
        <Panel
          id="balance"
          title="Balance after costs"
          aside={<Balance book={book} clock={clock} />}
        >
          <Await from={equity} what="the balance chart" height={[510, 500]}>
            {(e) => <Chart book={book} equity={e} clock={clock} />}
          </Await>
          <Travel
            book={book}
            clock={clock}
            events={events}
            filter={filter}
            speed={speed}
            onFilter={(id) => setParams({ event: id === "all" ? null : id })}
            onSpeed={(n) => setParams({ speed: String(n) })}
          />
          <p className="mt-3 text-sm leading-5 text-muted-foreground">
            Later days are hidden. The scale covers the whole period, so it
            stays still. The three comparisons are saved once a week. The page
            opens on the day with most open positions,{" "}
            {date(book.dates[book.openOn])}.
          </p>
        </Panel>
        <div className="grid grid-rows-[auto_1fr] gap-px sm:max-split:grid-cols-2 sm:max-split:grid-rows-1">
          <Panel id="limits" title="Limits in use">
            <Limits book={book} clock={clock} />
          </Panel>
          <Panel id="year" title="This year so far">
            <Year book={book} clock={clock} />
          </Panel>
        </div>
        <Panel
          id="currencies"
          title="Nine currencies against the dollar"
          aside="Action is the plan for the next fixing. Position is what it owns now."
          className="pb-0"
        >
          <Currencies book={book} clock={clock} picked={picked} onPick={pick} />
          <Reason book={book} clock={clock} period={period} currency={picked} />
        </Panel>
        <div className="grid grid-rows-[auto_1fr] gap-px sm:max-split:grid-cols-2 sm:max-split:grid-rows-1">
          <Panel id="orders" title="Orders waiting for the next fixing">
            <Orders book={book} clock={clock} />
          </Panel>
          <Panel
            id="log"
            title="What happened"
            aside={
              filter === "all" ? "Newest first" : `${FILTERS[filter].name} only`
            }
            className="pb-0"
          >
            <Log book={book} clock={clock} events={events} />
          </Panel>
        </div>
      </div>
    </div>
  )
}

function Balance({ book, clock }: { book: Book; clock: Clock }) {
  const { row } = useNow(clock)
  const open = book.open.filter((numbers) => numbers[row] >= 0).length
  return (
    <span>
      <strong className="text-foreground">{money(book.balance[row])}</strong>,{" "}
      {plural(open, "open position")}
    </span>
  )
}
