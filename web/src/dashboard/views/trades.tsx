import { useMemo } from "react"
import { Await, Nothing } from "@/components/states"
import { Button } from "@/components/ui/button"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"
import { sectionHref } from "../route"
import { Results, Running } from "../trades/charts"
import { inOrder, readOrder } from "../trades/columns"
import { download, toCsv } from "../trades/csv"
import { type Book, loadBook } from "../trades/data"
import { FilterBar } from "../trades/filter-bar"
import { applyPicks, byOutcome, NO_FILTERS, readPicks } from "../trades/filters"
import { Groups } from "../trades/groups"
import {
  binRange,
  histogram,
  readGroup,
  runningTotal,
  totalsOf,
} from "../trades/totals"
import { TotalsStrip } from "../trades/totals-strip"
import { TradePanel } from "../trades/trade-panel"
import { useWide } from "../trades/use-wide"
import { PAGE, TradeTable } from "../trades/trade-table"
import { matchSentence } from "../trades/words"
import type { ViewProps } from "../views"

export default function Trades(props: ViewProps) {
  const data = useData(`blotter/${props.period}`, () => loadBook(props.period))
  return (
    <Await from={data} what="the trades" height={[3000, 1320]}>
      {(book) => <Log book={book} {...props} />}
    </Await>
  )
}

const wholeNumber = (text: string | null) =>
  text && /^\d{1,6}$/.test(text) ? Number(text) : null

/** The page in the address, or the page of the open trade, or the first. */
function pageOf(asked: number | null, at: number, pages: number) {
  if (asked && asked <= pages) return asked
  return at < 0 ? 1 : Math.floor(at / PAGE) + 1
}

function Log({ book, period, params, setParams }: ViewProps & { book: Book }) {
  const { trades, dates } = book
  const address = params.toString()
  const view = useMemo(() => {
    const asked = new URLSearchParams(address)
    const picks = readPicks(asked, trades)
    const order = readOrder(asked.get("sort"))
    const matching = applyPicks(trades, picks)
    return { picks, order, matching, sorted: inOrder(matching, order) }
  }, [address, trades])
  const { picks, order, matching, sorted } = view

  const all = useMemo(() => totalsOf(trades), [trades])
  const range = useMemo(() => binRange(trades), [trades])
  const bins = useMemo(() => histogram(matching, range), [matching, range])
  const points = useMemo(
    () => runningTotal(trades, matching, dates),
    [trades, matching, dates]
  )

  const on = Object.keys(picks).length
  const open = trades[(wholeNumber(params.get("trade")) ?? 0) - 1]
  const page = pageOf(
    wholeNumber(params.get("page")),
    open ? sorted.indexOf(open) : -1,
    Math.max(1, Math.ceil(sorted.length / PAGE))
  )
  // Another filter makes another list, so the old page number means nothing.
  const filter = (changes: Record<string, string | null>) =>
    setParams("group" in changes ? changes : { ...changes, page: null })
  const clear = () => filter(NO_FILTERS)
  // On a small screen an open trade covers the page, so Back must close it. Leave the list
  // behind as a step of its own.
  const wide = useWide()
  const change = (changes: Record<string, string | null>) => {
    if (changes.trade && !open && !wide)
      window.history.pushState(null, "", window.location.href)
    setParams(changes)
  }

  return (
    <>
      <FilterBar trades={trades} picks={picks} change={filter} />
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <p role="status" className="mr-auto min-h-6 font-semibold">
          {matchSentence(matching.length, trades.length, on)}
        </p>
        <Button
          variant="outline"
          className="sm:min-h-10"
          disabled={!on}
          onClick={clear}
        >
          Clear the filters
        </Button>
        <Button
          variant="outline"
          className="sm:min-h-10"
          disabled={!sorted.length}
          onClick={() =>
            download(
              `trademaster-trades-${period === "final" ? "final-test" : "practice"}-${sorted.length}.csv`,
              toCsv(sorted)
            )
          }
        >
          Download CSV
        </Button>
      </div>
      <TotalsStrip
        matching={totalsOf(matching)}
        all={all}
        filtered={on > 0}
        byOutcome={byOutcome(picks)}
        start={trades[0].balance}
      />
      <p className="mt-1 text-base leading-5 text-muted-foreground">
        If you filter until something looks good, you fall into{" "}
        <a href={sectionHref("tuning")}>the same trap as tuning</a>.
      </p>

      <div className="panel mt-4 overflow-hidden roomy:grid roomy:grid-cols-[minmax(0,1fr)_26rem] roomy:grid-rows-[auto_1fr]">
        <div className="min-w-0">
          {sorted.length ? (
            <TradeTable
              trades={sorted}
              order={order}
              page={page}
              open={open}
              change={change}
            />
          ) : (
            <Nothing title="No trade matches">
              These filters leave no trade.{" "}
              <Button variant="outline" onClick={clear}>
                Clear the filters
              </Button>
            </Nothing>
          )}
        </div>
        {open && (
          <div className="roomy:col-start-2 roomy:row-span-2 roomy:row-start-1 roomy:border-l roomy:border-border">
            <TradePanel
              trade={open}
              book={book}
              period={period}
              trades={sorted}
              change={setParams}
            />
          </div>
        )}
        <div
          className={cn(
            "grid content-start gap-5 border-t border-border p-4",
            // An open trade takes the side, and the charts move under the table.
            open ? "roomy:grid-cols-2" : "roomy:border-t-0 roomy:border-l"
          )}
        >
          <div className="min-w-0 space-y-5">
            <Results bins={bins} />
            <Running points={points} filtered={on > 0} />
          </div>
          <Groups
            trades={trades}
            picks={picks}
            group={readGroup(params.get("group"))}
            change={filter}
          />
        </div>
      </div>
      <p className="mt-3 max-w-[72rem] text-sm leading-5 text-muted-foreground">
        Price, interest, costs and net are in US dollars. Price is the gain from
        the price alone. Result, worst and best are multiples of the loss that
        was planned at the stop, so −1.00× is the whole planned loss. Worst and
        best use one price a day. Interest is after a holding charge of{" "}
        {book.holdingCharge}% a year. {book.label}
      </p>
    </>
  )
}
