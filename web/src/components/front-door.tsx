import { PERIOD_NAMES } from "@/components/footer"
import { Skeleton } from "@/components/ui/skeleton"
import { load } from "@/lib/data"
import { shortResult } from "@/lib/results"
import type { Period, Summary } from "@/lib/types"
import { useData } from "@/lib/use-data"

/** What this is and how it did, before anything else. Every line keeps its place while it loads. */
export function FrontDoor({ periods }: { periods: Period[] }) {
  const key = `summaries/${periods.join()}`
  const data = useData(key, () => Promise.all(periods.map(load.summary)))
  const loading = data.status === "loading"
  const summaries = data.status === "ready" ? data.data : []
  return (
    <div className="mt-2 w-full max-w-3xl text-base leading-6">
      <p>
        Five simple rules, called factors, look at nine currencies once a day.
        Together they say BUY, SELL or STAY OUT. After costs, it did this:
      </p>
      <dl className="mt-1.5 grid border-y border-foreground/30 sm:grid-cols-2 sm:gap-x-8">
        {periods.map((period, i) => (
          <div
            key={period}
            className="flex min-h-8 items-baseline justify-between gap-x-3"
          >
            <dt>
              {PERIOD_NAMES[period]}
              {summaries[i] && `, ${yearsOf(summaries[i])}`}
            </dt>
            <dd className="font-heading text-xl font-bold whitespace-nowrap">
              {loading ? (
                <Skeleton className="h-5 w-24" />
              ) : (
                shortResult(summaries[i])
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p
        role="status"
        className="mt-1.5 min-h-12 font-bold sm:min-h-6"
        aria-busy={loading}
      >
        {loading ? (
          <span className="sr-only">Loading the results</span>
        ) : (
          readingOf(summaries)
        )}
      </p>
    </div>
  )
}

const yearsOf = (s: Summary) => `${s.start.slice(0, 4)} to ${s.end.slice(0, 4)}`

/** The words fixed before the final test. They are about that test, so practice alone has none. */
function readingOf(summaries: Summary[]): string {
  if (summaries.length === 0) return "The results could not be loaded."
  const final = summaries.find((s) => s.period === "final")
  return final?.reading?.join(" ") ?? "The final test has not been run yet."
}
