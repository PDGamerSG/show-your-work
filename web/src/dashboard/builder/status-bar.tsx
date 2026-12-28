import { plural, signedPercent } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Facts } from "./facts"
import { gain } from "./facts-table"
import { luckOf } from "./luck"
import { bestOf, type Session } from "./session"
import { score } from "./words"

/** The numbers that matter most, always on the screen while the settings change. */
export function StatusBar({
  facts,
  session,
  days,
  waiting,
}: {
  facts: Facts
  session: Session
  days: number
  waiting: boolean
}) {
  const { tries } = session
  const best = bestOf(tries)
  const { mark } = luckOf(tries.length, days)
  const cells = [
    {
      name: "Return",
      value: waiting ? "…" : signedPercent(facts.totalReturn),
      colour: waiting ? "" : gain(facts.totalReturn),
    },
    { name: "Tries", value: String(tries.length) },
    { name: "Your best", value: best ? score(best.score) : "none" },
    {
      name: "Luck mark",
      value: mark === null ? "2 tries needed" : score(mark),
      small: mark === null,
    },
  ]
  return (
    <div className="sticky bottom-0 z-20 -mx-4 border-t border-input bg-raised px-4 pb-[env(safe-area-inset-bottom,0px)] sm:-mx-6 sm:px-6">
      {/* The one announcement for each run. */}
      <p role="status" className="sr-only">
        {waiting
          ? ""
          : facts.trades
            ? `Practice return ${signedPercent(facts.totalReturn)}. ${plural(tries.length, "try", "tries")}.`
            : "This system never trades."}
      </p>
      <dl
        aria-label="Practice return, and the count of tries"
        className="grid h-14 grid-cols-[repeat(4,auto)] items-center justify-between gap-x-2 sm:flex sm:gap-x-10"
      >
        {cells.map((cell) => (
          <div
            key={cell.name}
            className="min-w-0 sm:flex sm:items-baseline sm:gap-2"
          >
            <dt className="text-sm leading-4.5 whitespace-nowrap text-muted-foreground">
              {cell.name}
            </dt>
            <dd
              className={cn(
                "leading-5.5 font-semibold whitespace-nowrap sm:min-w-14",
                cell.small ? "text-sm font-normal" : "text-base sm:text-lg",
                cell.colour
              )}
            >
              {cell.value}
            </dd>
          </div>
        ))}
        {session.locked !== null && (
          <div className="hidden text-base text-muted-foreground split:block">
            <dt className="sr-only">Final years</dt>
            <dd>Final years open. New tries are marked.</dd>
          </div>
        )}
      </dl>
    </div>
  )
}
