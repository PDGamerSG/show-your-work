import { PERIOD_NAMES } from "@/components/footer"
import { buttonVariants } from "@/components/ui/button"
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
      {couldBeLuck && <span className="block">Luck could explain it.</span>}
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
    <div className="w-full lg:pt-3">
      <div
        role="status"
        aria-busy={loading}
        className="min-h-[2.1em] text-[clamp(2.125rem,9.6vw,2.75rem)] leading-[1.05] font-semibold tracking-[-0.035em] text-balance sm:text-[3.25rem] lg:min-h-[3.15em] xl:text-[3.5rem]"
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
      <p className="mt-4 max-w-[34rem] text-lg leading-7 text-muted-foreground">
        Each day, {FACTORS.length} factors vote to BUY, SELL or STAY OUT of{" "}
        {Object.keys(CURRENCY_NAMES).length} currencies against the US dollar.
      </p>
      <dl className="mt-6 grid grid-cols-2 divide-x divide-border border-y border-border py-3 [&>*+*]:pl-5">
        {periods.map((period, i) => (
          <div key={period} className="flex flex-col">
            <dt className="text-base">
              {PERIOD_NAMES[period]}
              <span className="block min-h-[1.375em] text-sm text-muted-foreground">
                {summaries[i] && ` ${yearsOf(summaries[i])}`}
              </span>
            </dt>
            <dd className="mt-1 min-h-7 text-xl leading-7 font-semibold whitespace-nowrap">
              {loading ? (
                <Skeleton className="mt-1 h-5 w-24 motion-reduce:animate-none" />
              ) : (
                shortResult(summaries[i])
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 min-h-13 font-semibold">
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
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <a
          data-slot="button"
          className={buttonVariants()}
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
        <span className="text-sm text-muted-foreground max-sm:w-full">
          Above cash after costs
        </span>
      </div>
    </div>
  )
}

const yearsOf = (s: Summary) => `${s.start.slice(0, 4)} to ${s.end.slice(0, 4)}`
