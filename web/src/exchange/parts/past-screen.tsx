import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { formatPercent, formatPrice } from "@/exchange/lib/format"
import {
  decisionLink,
  digitsOf,
  loadPast,
  rowOf,
  yearBefore,
  type PastPrices,
} from "@/exchange/lib/past"
import { PastChart } from "@/exchange/lib/past-chart"
import { CURRENCY_NAMES } from "@/lib/day"
import { longDate } from "@/lib/format"
import { CoinLogo } from "./coin-logo"
import { Link } from "./link"
import { Panel } from "./panel"
import { Skeleton } from "./skeleton"
import { Tabs } from "./tabs"

const SPANS = [
  { value: "1", label: "1 year", years: 1 },
  { value: "5", label: "5 years", years: 5 },
  { value: "all", label: "All", years: null },
] as const
/** The day that One day opens on too: the yen fell, and the system had a view. */
const OPENS_ON = "2020-02-19"
type Span = (typeof SPANS)[number]["value"]

/** Real prices that the test used. They can be looked at, not traded. */
export function PastScreen({ path }: { path: string }) {
  const [past, setPast] = useState<PastPrices | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let current = true
    loadPast().then(
      (loaded) => current && setPast(loaded),
      () => current && setFailed(true)
    )
    return () => {
      current = false
    }
  }, [attempt])

  return (
    <main
      id="main"
      className="mx-auto flex w-full max-w-[1440px] flex-col gap-3 p-3 sm:p-5"
    >
      <title>Past prices · Practice exchange</title>
      {past ? (
        <Prices past={past} asked={path.split("/")[2]} />
      ) : failed ? (
        <div role="alert" className="flex flex-col items-center gap-3 py-24">
          <p>The past prices could not be loaded.</p>
          <Button
            variant="outline"
            onClick={() => {
              setFailed(false)
              setAttempt(attempt + 1)
            }}
          >
            Try again
          </Button>
        </div>
      ) : (
        <div role="status">
          <span className="sr-only">Loading the past prices</span>
          <Skeleton className="h-[36rem] w-full rounded-xl" />
        </div>
      )}
    </main>
  )
}

function Prices({ past, asked }: { past: PastPrices; asked?: string }) {
  const { dates } = past
  const currencies = Object.keys(past.prices)
  const currency = asked && currencies.includes(asked) ? asked : "JPY"
  const prices = past.prices[currency]
  const [day, setDay] = useState(OPENS_ON)
  const [span, setSpan] = useState<Span>("5")
  const row = rowOf(dates, day)
  const price = prices[row]
  const digits = digitsOf(prices.at(-1)!)
  const year = yearBefore(dates, row)
  const link = decisionLink(past, row, currency)
  const since = (from: number | null) =>
    from === null || from < 0
      ? "not on file"
      : formatPercent(price / prices[from] - 1)

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">
        {CURRENCY_NAMES[currency]} in US dollars
      </h1>
      <nav aria-label="Currency" className="flex flex-wrap gap-1.5">
        {currencies.map((code) => (
          <Link
            key={code}
            href={`/past/${code}`}
            aria-current={code === currency ? "page" : undefined}
            className={`flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm font-semibold transition-[background-color,border-color,color,scale] active:scale-[0.97] ${code === currency ? "border-foreground bg-foreground text-background" : "border-border bg-raised text-muted-foreground hover:border-foreground/40 hover:text-foreground"}`}
          >
            <CoinLogo asset={code} className="h-5 w-5" />
            {code}
          </Link>
        ))}
      </nav>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel
          header={
            <Tabs
              className="w-full max-w-xs"
              label="How much to show"
              options={SPANS}
              value={span}
              onChange={setSpan}
            />
          }
        >
          <Chart
            dates={dates}
            prices={prices}
            digits={digits}
            day={dates[row]}
            years={SPANS.find((s) => s.value === span)!.years}
            onPick={setDay}
          />
          <p className="border-t border-border px-4 py-2 text-xs leading-5 text-muted-foreground">
            One price a day, held until the next. Click the chart to pick a day.
          </p>
        </Panel>
        <Panel label="One day">
          <div className="flex flex-col gap-4 p-4">
            <div>
              <label
                htmlFor="past-day"
                className="mb-2 block text-xs text-muted-foreground"
              >
                Pick a day, {dates[0].slice(0, 4)} to{" "}
                {dates.at(-1)!.slice(0, 4)}
              </label>
              <input
                id="past-day"
                type="date"
                min={dates[0]}
                max={dates.at(-1)}
                value={day}
                onChange={(e) => e.target.value && setDay(e.target.value)}
                className="h-11 w-full rounded-lg border border-border bg-foreground/5 px-3 text-base"
              />
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  disabled={row === 0}
                  onClick={() => setDay(dates[row - 1])}
                >
                  Day before
                </Button>
                <Button
                  variant="outline"
                  disabled={row === dates.length - 1}
                  onClick={() => setDay(dates[row + 1])}
                >
                  Next day
                </Button>
              </div>
            </div>
            <div aria-live="polite">
              <p className="text-3xl font-semibold tracking-tight">
                ${formatPrice(price, digits)}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {longDate(dates[row])}
                {dates[row] !== day && ", the last price before your day"}
              </p>
              <dl className="mt-3 text-sm">
                {[
                  ["Since the day before", since(row - 1)],
                  ["Since a year before", since(year)],
                ].map(([name, value]) => (
                  <div
                    key={name}
                    className="flex justify-between gap-4 border-t border-border py-2"
                  >
                    <dt className="text-muted-foreground">{name}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
            {link ? (
              <a
                href={link}
                data-slot="button"
                className="flex min-h-11 items-center justify-center rounded-lg bg-foreground px-4 text-center text-sm font-semibold text-background transition-[background-color,scale] hover:bg-foreground/85 active:scale-[0.98]"
              >
                See what our system decided that day
              </a>
            ) : (
              <p className="text-sm text-muted-foreground">
                The test ended on this day, so there is no decision for the next
                one.
              </p>
            )}
            <p className="text-xs leading-5 text-muted-foreground">
              You cannot trade here. A price set once a day has no order book.
              To practise, use the{" "}
              <a href="#/trade/EUR_USD" data-slot="link" className="underline">
                simulated prices
              </a>
              . The central bank publishes these rates for information, not for
              trading.
            </p>
          </div>
        </Panel>
      </div>
    </>
  )
}

function Chart({
  dates,
  prices,
  digits,
  day,
  years,
  onPick,
}: {
  dates: string[]
  prices: number[]
  digits: number
  day: string
  years: number | null
  onPick: (day: string) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const chart = useRef<PastChart | null>(null)
  useEffect(() => {
    const drawn = new PastChart(box.current!, onPick)
    chart.current = drawn
    const paint = () => drawn.paint()
    window.addEventListener("themechange", paint)
    return () => {
      window.removeEventListener("themechange", paint)
      drawn.destroy()
    }
  }, [onPick])
  useEffect(
    () => chart.current?.show(dates, prices, digits),
    [dates, prices, digits]
  )
  useEffect(() => chart.current?.look(day, years), [day, years, prices])
  return <div ref={box} className="h-[22rem] sm:h-[30rem]" />
}
