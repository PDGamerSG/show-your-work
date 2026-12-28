import { PERIOD_NAMES } from "@/components/footer"
import { Trails } from "@/components/home/trails"
import { buttonVariants } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { load } from "@/lib/data"
import { percent } from "@/lib/format"
import { CURRENCY_NAMES, FACTORS } from "@/lib/day"
import { shortResult } from "@/lib/results"
import type { Period, Summary } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"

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
    <div className="relative isolate flex min-h-[calc(100svh-6.75rem)] flex-col overflow-hidden sm:min-h-[min(calc(100svh-var(--bar)),54rem)]">
      <div className="hero-glow absolute inset-0 -z-10" />
      <div className="-z-10 max-sm:order-1 max-sm:h-56 sm:absolute sm:inset-0">
        {/* The practice years, so the picture gives no answer to the lineup away. */}
        <Trails period={periods[0]} />
      </div>
      <div className="shell flex flex-col justify-center pt-10 pb-4 sm:grow sm:py-14">
        <div
          role="status"
          aria-busy={loading}
          className="min-h-[2em] text-[clamp(1.75rem,9.4vw,3rem)] leading-none font-semibold tracking-[-0.04em] sm:text-[4rem] lg:text-[5.25rem]"
        >
          {loading ? (
            <>
              <span className="sr-only">Loading the results</span>
              <Skeleton className="h-[0.9em] w-4/5 max-w-xl motion-reduce:animate-none" />
            </>
          ) : result ? (
            headline(result)
          ) : (
            "The results could not be loaded."
          )}
        </div>
        <p className="mt-5 max-w-[27rem] text-lg leading-7 text-muted-foreground sm:mt-6">
          Each day, {FACTORS.length} factors vote to BUY, SELL or STAY OUT of{" "}
          {Object.keys(CURRENCY_NAMES).length} currencies against the US dollar.
        </p>
        <div className="mt-7 flex flex-wrap gap-3 sm:mt-9">
          <a
            data-slot="button"
            className={cn(buttonVariants(), "h-12 px-6 max-sm:w-full")}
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
          <a
            data-slot="button"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "h-12 px-6 max-sm:w-full"
            )}
            href="dashboard/"
          >
            Open the dashboard
          </a>
        </div>
      </div>
      <div className="shell pb-6 max-sm:order-2 max-sm:mt-auto sm:pb-8">
        <p className="mb-4 text-sm text-muted-foreground sm:text-right">
          Practice years, smoothed. Green is a real factor. Blue is a fake.
        </p>
        <div className="grid gap-x-10 gap-y-3 border-t border-foreground/15 pt-4 sm:grid-cols-[auto_1fr] sm:items-center">
          <dl className="grid grid-cols-2 gap-x-10">
            {periods.map((period, i) => (
              <div key={period}>
                <dt className="text-sm leading-5">
                  {PERIOD_NAMES[period]}
                  <span className="text-muted-foreground">
                    {summaries[i] && ` ${yearsOf(summaries[i])}`}
                  </span>
                </dt>
                <dd className="min-h-7 text-lg leading-7 font-semibold whitespace-nowrap">
                  {loading ? (
                    <Skeleton className="mt-1 h-5 w-24 motion-reduce:animate-none" />
                  ) : (
                    shortResult(summaries[i])
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <p className="min-h-12 font-semibold sm:min-h-6 sm:text-right">
            {result && !final && "The final test has not been run yet."}
            {final?.reading && (
              <>
                <span className="sr-only">
                  In the words we fixed before the final test.{" "}
                </span>
                <span>{final.reading.join(" ")}</span>
                <span className="block text-sm font-normal text-muted-foreground">
                  The target was {percent(final.target_monthly, 2)} a month.
                </span>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  )
}

const yearsOf = (s: Summary) => `${s.start.slice(0, 4)} to ${s.end.slice(0, 4)}`
