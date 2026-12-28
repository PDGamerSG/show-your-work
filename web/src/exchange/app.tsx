import { useSyncExternalStore } from "react"
import { isDummy } from "./lib/dummy"
import { FIRST, modeOf, pathTo, sectionOf } from "./lib/modes"
import { AppBar } from "./parts/app-bar"
import { ArrowUpRight } from "./parts/icons"
import { Link } from "./parts/link"
import { Markets } from "./parts/markets"
import { PastScreen } from "./parts/past-screen"
import { TradeScreen } from "./parts/trade-screen"

const follow = (tell: () => void) => {
  window.addEventListener("hashchange", tell)
  return () => window.removeEventListener("hashchange", tell)
}
const pathNow = () => window.location.hash.slice(1) || `/trade/${FIRST.dummy}`

export function App() {
  const path = useSyncExternalStore(follow, pathNow)
  const mode = modeOf(path)
  const asked = /\/trade\/([A-Za-z0-9]+_[A-Za-z0-9_]+)$/.exec(path)?.[1]
  // An old link to a live market has no simulated version, so it opens the list of markets.
  const symbol = asked && (mode === "live" || isDummy(asked)) ? asked : null
  return (
    // The trading screen fills the window. The list of markets scrolls.
    <div className={symbol ? "flex h-dvh min-h-[44rem] flex-col" : ""}>
      <a
        href="#main"
        data-slot="link"
        onClick={(event) => {
          // The address names the open screen, so move the focus without changing it.
          event.preventDefault()
          document.getElementById("main")?.scrollIntoView()
        }}
        className="sr-only z-[100] rounded-lg bg-foreground px-4 py-2 text-background focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to the exchange
      </a>
      <AppBar path={path} />
      {sectionOf(path) === "past" ? (
        <PastScreen path={path} />
      ) : symbol ? (
        <TradeScreen key={`${mode} ${symbol}`} symbol={symbol} />
      ) : (
        <MarketsPage key={mode} />
      )}
    </div>
  )
}

function MarketsPage() {
  const live = modeOf(pathNow()) === "live"
  return (
    <main
      id="main"
      className="mx-auto w-full max-w-[1440px] px-4 pt-8 pb-8 sm:px-8 sm:pt-10 lg:px-12"
    >
      <title>Markets · Practice exchange</title>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 className="text-4xl font-semibold tracking-[-0.035em]">
            Markets
          </h1>
          <p className="mt-2 text-muted-foreground">
            {live
              ? "Live prices. Pick one to watch it."
              : "Simulated prices. Pick a currency and trade it with fake money."}
          </p>
        </div>
        <Link
          href={pathTo(`/trade/${FIRST[live ? "live" : "dummy"]}`)}
          className="inline-flex h-11 items-center gap-3 rounded-lg border border-border bg-card px-4 text-sm font-medium transition-colors hover:bg-muted"
        >
          {live ? "Watch a market" : "Start trading"}{" "}
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>
      <Markets />
    </main>
  )
}
