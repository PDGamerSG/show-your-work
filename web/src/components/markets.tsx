import { Await } from "@/components/states"
import { load } from "@/lib/data"
import { signedMoney } from "@/lib/format"
import { marketsOf, type Market } from "@/lib/markets"
import type { Period } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { dayHash } from "@/lib/use-day-link"
import { cn } from "@/lib/utils"

const SIGNS: Record<string, string> = {
  EUR: "€",
  JPY: "¥",
  GBP: "£",
  CHF: "Fr",
  AUD: "A$",
  NZD: "N$",
  CAD: "C$",
  SEK: "kr",
  NOK: "kr",
}

/** The nine currencies as a list of markets. Each opens a day on which we traded it. */
export function Markets({ period }: { period: Period }) {
  const data = useData(`markets/${period}`, () =>
    load.trades(period).then(marketsOf)
  )
  return (
    <section
      id="markets"
      aria-labelledby="markets-title"
      className="panel mt-4 scroll-mt-4 overflow-hidden lg:mt-5"
    >
      <div className="flex items-baseline justify-between gap-4 px-4 pt-4 pb-3 sm:px-5">
        <h2 id="markets-title" className="text-lg">
          Nine currencies
        </h2>
        <p className="text-sm text-muted-foreground">Profit after costs</p>
      </div>
      <Await from={data} what="the currencies" height={[513, 513, 171]}>
        {(markets) => (
          <ul className="grid gap-px border-t border-border bg-border xl:grid-cols-3">
            {markets.map((m) => (
              <Row key={m.currency} market={m} period={period} />
            ))}
          </ul>
        )}
      </Await>
    </section>
  )
}

function Row({ market: m, period }: { market: Market; period: Period }) {
  const up = m.net > 0
  const line = (
    <>
      <span
        aria-hidden="true"
        className="flex size-8 items-center justify-center rounded-full bg-raised text-sm font-semibold xl:max-2xl:hidden"
      >
        {SIGNS[m.currency]}
      </span>
      <span className="min-w-0">
        <span className="block leading-5 font-semibold">{m.currency}</span>
        <span className="block text-sm leading-4 text-balance text-muted-foreground">
          {m.name}
        </span>
      </span>
      <Spark values={m.running} up={up} />
      <span
        className={cn(
          "text-right font-semibold",
          m.net === 0 ? "text-noview" : up ? "text-for" : "text-against"
        )}
      >
        {signedMoney(m.net)}
      </span>
    </>
  )
  const grid =
    "grid h-14 grid-cols-[auto_minmax(0,1fr)_3.5rem_5.25rem] sm:grid-cols-[auto_minmax(0,1fr)_4.5rem_5.5rem] xl:max-2xl:grid-cols-[minmax(0,1fr)_3rem_5rem] items-center gap-3 px-4 sm:px-5"
  return (
    <li className="bg-panel">
      {m.last ? (
        <a
          href={dayHash(period, { date: m.last, currency: m.currency })}
          data-slot="market"
          className={cn(
            grid,
            "-outline-offset-2 transition-colors hover:bg-raised active:bg-raised"
          )}
        >
          {line}
        </a>
      ) : (
        <div className={grid}>{line}</div>
      )}
    </li>
  )
}

const W = 72
const H = 28

function Spark({ values, up }: { values: number[]; up: boolean }) {
  const low = Math.min(...values)
  const span = Math.max(...values) - low || 1
  const last = values.length - 1 || 1
  const path = values
    .map(
      (v, i) =>
        `${((i / last) * W).toFixed(1)} ${(H - 2 - ((v - low) / span) * (H - 4)).toFixed(1)}`
    )
    .join("L")
  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true" className="h-7 w-full">
      <path
        d={`M${path}`}
        fill="none"
        stroke={up ? "var(--for)" : "var(--against)"}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  )
}
