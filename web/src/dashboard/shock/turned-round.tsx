import { Button } from "@/components/ui/button"
import { count, date, percent } from "@/lib/format"
import type { ShockFile } from "./data"
import { MOST } from "./settings"
import {
  daysThisLarge,
  dollarMove,
  dollarNeeded,
  type Day,
  type Needed,
} from "./sums"
import { plainPercent } from "./words"

const WHY = {
  reached: "Already reached on this day",
  cancels: "No dollar move does it. Buys and sells cancel out.",
  "below-zero": "No such move. Prices would fall below zero.",
}

/** Rounded away from zero, so the limit is reached and not missed by a hair. */
const enough = (dollar: number) =>
  (Math.sign(dollar) * Math.ceil(Math.abs(dollar) * 1e4 + 0.01)) / 100

function Answer({
  needed,
  open,
  history,
}: {
  needed: Needed
  open: boolean
  history: ShockFile["history"]
}) {
  if (needed.kind !== "move")
    return (
      <p className="text-base leading-5">
        {open || needed.kind === "reached"
          ? WHY[needed.kind]
          : "No position is open, so no move does it."}
      </p>
    )
  const days = daysThisLarge(history, "USD", needed.dollar)
  return (
    <>
      <p className="text-base leading-5 font-medium tabular-nums">
        {/* A price can more than double, but "down 119%" reads as an error. */}
        {needed.dollar <= -1
          ? "Every currency up"
          : `Dollar ${needed.dollar > 0 ? "up" : "down"}`}{" "}
        {percent(Math.abs(needed.dollar), 2)}
      </p>
      <p className="text-sm leading-4.5 text-muted-foreground tabular-nums">
        {days
          ? `${count(days)} of ${count(history.days)} days`
          : "No day on file moved this much"}
      </p>
    </>
  )
}

/** The question the other way: how large must a dollar move be to reach each limit? */
export function TurnedRound({
  file,
  day,
  tryMove,
}: {
  file: ShockFile
  day: Day
  tryMove: (percent: number) => void
}) {
  const largest = file.shocks
    .filter((s) => s.currency === "USD" && s.fixings === 1)
    .sort(
      (a, b) => Math.abs(dollarMove(b.moves)) - Math.abs(dollarMove(a.moves))
    )[0]
  return (
    <section aria-labelledby="turned">
      <h2 id="turned" className="text-lg leading-6">
        How large must a dollar move be?
      </h2>
      <ul className="mt-2">
        {(["halve", "flat", "retire"] as const).map((name) => {
          const needed = dollarNeeded(day, file.limits[name])
          const percentNeeded =
            needed.kind === "move" ? enough(needed.dollar) : null
          return (
            <li
              key={name}
              className="grid min-h-16 grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-x-3 border-t border-border py-2"
            >
              <p className="text-base leading-5 font-medium">
                {plainPercent(file.limits[name])} fall
              </p>
              <div>
                <Answer
                  needed={needed}
                  open={day.weight.some(Boolean)}
                  history={file.history}
                />
              </div>
              {percentNeeded !== null && Math.abs(percentNeeded) <= MOST && (
                <Button
                  variant="outline"
                  size="sm"
                  className="font-medium"
                  aria-label={`Try the move for the ${plainPercent(file.limits[name])} fall`}
                  onClick={() => tryMove(percentNeeded)}
                >
                  Try it
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      <p className="border-t border-border pt-2.5 text-sm leading-5 text-muted-foreground">
        One move at one fixing, the same for all nine currencies. The falls
        count from the highest balance.{" "}
        {largest &&
          `The largest dollar move on file at one fixing was ${percent(Math.abs(dollarMove(largest.moves)))}, on ${date(largest.end)}. A larger one can still come.`}
      </p>
    </section>
  )
}
