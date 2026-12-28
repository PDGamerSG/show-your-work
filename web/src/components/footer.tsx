import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import type { Index, Period } from "@/lib/types"

export const PERIOD_NAMES: Record<Period, string> = {
  development: "Practice",
  final: "Final test",
}

/** The day the one final test ran, from final_receipt.json. footer.test.tsx compares the two. */
export const OPENED = "28 Dec 2026"

export const DEMO = "https://youtu.be/0PdsGRZP7GA"
export const REPOSITORY = "https://github.com/PDGamerSG/trademaster"
const FILES = REPOSITORY + "/blob/main"
export const AI_LOG = `${FILES}/docs/AI_LOG.md`
export const REPORT = `${FILES}/reports/final.md`
export const SUMMARY = `${FILES}/submission/one-page.pdf`
const logs = Object.keys(import.meta.glob("../../../docs/*_LOG.md"))

const SOURCES = [
  [
    "European Central Bank",
    "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html",
    "daily exchange rates and the euro deposit rate",
  ],
  [
    "Bank for International Settlements",
    "https://data.bis.org/",
    "central-bank interest rates and consumer prices",
  ],
  [
    "US Commodity Futures Trading Commission",
    "https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm",
    "weekly trader positions",
  ],
]

export function Footer({
  index,
  period,
  onPeriod,
}: {
  index: Index
  period: Period
  onPeriod: (p: Period) => void
}) {
  return (
    <footer id="sources" className="mt-16 border-t border-border bg-panel">
      <div className="shell grid gap-x-20 gap-y-10 py-12 lg:grid-cols-2">
        <div>
          <p className="text-2xl font-semibold tracking-tight">
            Past data only. Not advice.
          </p>
          <nav
            aria-label="Project files"
            className="mt-2 flex flex-wrap gap-x-6 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center"
          >
            <a href={REPOSITORY}>Code</a>
            {logs.map((path) => {
              const file = path.split("/").at(-1)!
              return (
                <a key={file} href={`${FILES}/docs/${file}`}>
                  {file.replace("_LOG.md", " log")}
                </a>
              )
            })}
            <a href={REPORT}>Final report</a>
            <a href={SUMMARY}>One-page summary</a>
          </nav>

          {index.periods.length > 1 && (
            <div className="mt-7">
              <p id="period-label" className="font-bold">
                Which years to show
              </p>
              <ToggleGroup
                variant="outline"
                aria-labelledby="period-label"
                value={[period]}
                onValueChange={(value) =>
                  value[0] && onPeriod(value[0] as Period)
                }
                className="mt-2 flex-wrap"
              >
                {index.periods.map((p) => (
                  <ToggleGroupItem key={p} value={p}>
                    {PERIOD_NAMES[p] ?? p}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <p className="mt-2 max-w-[42rem] text-base leading-6 text-muted-foreground">
                The system was built on the practice years.{" "}
                {index.periods.includes("final")
                  ? `The final test ran once, on ${OPENED}, India time. We added the extra checks and tools after it. An earlier dollar-yen experiment used 2017 data. We show the result without that year under “Leaving one out”.`
                  : "The final years stay locked until the rules are fixed."}
              </p>
            </div>
          )}
        </div>
        <div>
          <h2 className="text-lg">Where the data comes from</h2>
          <ul className="mt-2 max-w-[42rem] text-base text-muted-foreground [&_a]:inline-block [&_a]:py-0.5 [&_a]:text-foreground">
            {SOURCES.map(([name, link, what]) => (
              <li key={name} className="mt-1">
                Source: <a href={link}>{name}</a>, {what}.
              </li>
            ))}
          </ul>
          <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
            We changed the shape of the files and worked out dollar prices from
            euro rates. None of these organisations endorses this project. The
            reference rates are not prices anyone can trade at.
          </p>

          <dl className="mt-7 grid gap-x-6 gap-y-1 text-sm text-muted-foreground sm:grid-cols-[auto_1fr]">
            {[
              ["Code version", index.commit],
              ["Fingerprint of the rules", index.rules_sha256],
              ["Fingerprint of the data", index.data_sha256],
            ].map(([name, value]) => (
              <div key={name} className="mb-2 sm:contents">
                <dt>{name}</dt>
                <dd className="font-mono break-all">
                  {value || "not recorded"}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </footer>
  )
}
