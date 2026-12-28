import { useEffect, useSyncExternalStore } from "react"
import { ArrowUpRightIcon } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { isDummy } from "./lib/dummy"
import { FIRST, modeOf, pathNow, pathTo, sectionOf } from "./lib/modes"
import { AppBar } from "./parts/app-bar"
import { Link } from "./parts/link"
import { Markets } from "./parts/markets"
import { PastScreen } from "./parts/past-screen"
import { TradeScreen } from "./parts/trade-screen"

const follow = (tell: () => void) => {
  window.addEventListener("hashchange", tell)
  return () => window.removeEventListener("hashchange", tell)
}

/** The practice exchange. It stands beside the dashboard's menu and has addresses of its own. */
export default function Exchange() {
  const path = useSyncExternalStore(follow, pathNow)
  const mode = modeOf(path)
  const asked = /\/trade\/([A-Za-z0-9]+_[A-Za-z0-9_]+)$/.exec(path)?.[1]
  // An old link to a live market has no simulated version, so it opens the list of markets.
  const symbol = asked && (mode === "live" || isDummy(asked)) ? asked : null
  const screen = `${sectionOf(path)} ${symbol ? "trade" : "list"}`
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" })
  }, [screen])
  return (
    // The trading screen fills the window. The list of markets scrolls.
    <div
      className={
        symbol ? "flex h-[calc(100dvh-var(--bar))] min-h-[46rem] flex-col" : ""
      }
    >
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
      className="mx-auto w-full max-w-[100rem] px-4 pt-6 pb-10 sm:px-6"
    >
      <title>Markets · Practice exchange</title>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-2xl leading-tight sm:text-[1.75rem] xl:text-[2rem]">
            Markets
          </h1>
          <p className="mt-1 text-muted-foreground">
            {live
              ? "Live prices. Pick one to watch it."
              : "Simulated prices. Pick a currency and trade it with fake money."}
          </p>
        </div>
        <Link
          href={pathTo(`/trade/${FIRST[live ? "live" : "dummy"]}`)}
          className={buttonVariants()}
        >
          {live ? "Watch a market" : "Start trading"}
          <ArrowUpRightIcon aria-hidden="true" />
        </Link>
      </div>
      <Markets />
    </main>
  )
}
