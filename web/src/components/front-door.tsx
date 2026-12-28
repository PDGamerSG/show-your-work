import { PERIOD_NAMES } from "@/components/footer"
import { Skeleton } from "@/components/ui/skeleton"
import { load } from "@/lib/data"
import { CURRENCY_NAMES, FACTORS } from "@/lib/day"
import { shortResult } from "@/lib/results"
import type { Period, Summary } from "@/lib/types"
import { useData } from "@/lib/use-data"

function headline(s: Summary) {
  if (!s.trades) return "It never traded."
  if (s.total_return === null) return "There is no result."
  if (s.total_return === 0) return "It broke even."
  const { mean_daily_low: low, mean_daily_high: high } = s
  const couldBeLuck = low !== null && high !== null && low <= 0 && high >= 0
  return (
    <>
      It {shortResult(s)}.{" "}
      {couldBeLuck && (
        <span className="block xl:inline">Luck could explain it.</span>
      )}
    </>
  )
}

/** Always lead with the final test, even when the exercises show practice. */
export function FrontDoor({
  periods,
  onTour,
}: {
  periods: Period[]
  onTour: () => void
}) {
  const key = `summaries/${periods.join()}`
  const data = useData(key, () => Promise.all(periods.map(load.summary)))
  const loading = data.status === "loading"
  const summaries = data.status === "ready" ? data.data : []
  const final = summaries.find((s) => s.period === "final")
  const result = final ?? summaries[0]
  return (
    <div className="mt-4 w-full text-base leading-snug sm:mt-6">
      <div
        role="status"
        aria-busy={loading}
        className="min-h-[2.2em] font-heading text-[clamp(1.75rem,8vw,2.25rem)] leading-[1.1] font-bold tracking-tight sm:text-[2.75rem] xl:min-h-[1.1em]"
      >
        {loading ? (
          <>
            <span className="sr-only">Loading the results</span>
            <Skeleton className="h-[1em] w-4/5 motion-reduce:animate-none" />
          </>
        ) : result ? (
          headline(result)
        ) : (
          "The results could not be loaded."
        )}
      </div>
      <p className="mt-2 sm:text-lg">
        Each day, {FACTORS.length} factors vote to BUY, SELL or STAY OUT of{" "}
        {Object.keys(CURRENCY_NAMES).length} currencies against the US dollar.
      </p>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 border-y border-foreground/30 py-1.5 sm:gap-x-8 sm:py-2">
        {periods.map((period, i) => (
          <div
            key={period}
            className="flex flex-col md:flex-row md:items-center md:justify-between md:gap-x-2"
          >
            <dt>
              {PERIOD_NAMES[period]}
              <span className="block min-h-[1.375em] text-muted-foreground md:inline">
                {summaries[i] && ` ${yearsOf(summaries[i])}`}
              </span>
            </dt>
            <dd className="min-h-7 font-heading text-xl leading-7 font-bold whitespace-nowrap">
              {loading ? (
                <Skeleton className="mt-1 h-5 w-24 motion-reduce:animate-none" />
              ) : (
                shortResult(summaries[i])
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 min-h-11 font-bold md:min-h-7 md:text-lg">
        {result && !final && "The final test has not been run yet."}
        {final?.reading && (
          <>
            <span className="sr-only">
              In the words we fixed before the final test.{" "}
            </span>
            <span>{final.reading.join(" ")}</span>
          </>
        )}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <span className="text-muted-foreground max-sm:text-sm">
          Above cash after costs
        </span>
        <a
          className="inline-flex min-h-11 items-center"
          href="#day"
          onClick={(event) => {
            if (
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey
            )
              return
            event.preventDefault()
            onTour()
          }}
        >
          Take the one-minute tour
        </a>
      </div>
    </div>
  )
}

const yearsOf = (s: Summary) => `${s.start.slice(0, 4)} to ${s.end.slice(0, 4)}`
