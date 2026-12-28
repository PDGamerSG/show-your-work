import { useMemo } from "react"
import { PERIOD_NAMES } from "@/components/footer"
import { percent, signedPercent } from "@/lib/format"
import type { Period } from "@/lib/types"
import { cn } from "@/lib/utils"
import { PERIODS, type Mix, type Numbers } from "./data"
import { mixed, numbers, type Choice } from "./engine"
import { gain } from "./result"

const cell = "py-2 pr-1.5 pl-1 text-right whitespace-nowrap sm:pr-3 sm:pl-3"
// Hidden on a phone, and beside the parts until the screen is wide enough.
const wide = "max-sm:hidden split:max-roomy:hidden"
const edge = "border-l border-border"

/** Every fixed way at once, with the same settings as the visitor's mix. */
export function WaysTable({
  mix,
  choice,
  yearly,
  set,
}: {
  mix: Mix
  choice: Choice
  /** Fit again each January, where a way can. */
  yearly: boolean
  set: (changes: Record<string, string | null>) => void
}) {
  const { reset } = choice
  const results = useMemo(
    () =>
      mix.ways.map((way) => {
        const split = (yearly && way.yearly) || way.parts
        const found = (p: Period) =>
          numbers(mix.periods[p], mixed(mix.periods[p], split, reset))
        return { development: found("development"), final: found("final") }
      }),
    [mix, yearly, reset]
  )
  return (
    <section aria-labelledby="ways" className="p-4">
      <h2 id="ways" className="text-lg leading-6">
        Every way, side by side
      </h2>
      <p className="mt-1 text-base leading-5.5 text-muted-foreground">
        Fitted {yearly ? "again each January" : "once, on practice"}. The money
        is {reset === "never" ? "never reset" : "reset to the split each month"}
        . Press a name to pick it.
      </p>
      <table
        aria-labelledby="ways"
        className="mt-3 w-full text-base max-sm:text-sm"
      >
        <thead className="text-sm text-muted-foreground">
          <tr>
            <td />
            {PERIODS.flatMap((p) =>
              [2, 4].map((span) => (
                <th
                  key={`${p}-${span}`}
                  scope="colgroup"
                  colSpan={span}
                  className={cn(
                    "pb-1 pl-2 text-left font-medium text-foreground sm:pl-6",
                    span === 2 ? "sm:hidden split:max-roomy:table-cell" : wide,
                    p === "final" && edge
                  )}
                >
                  {PERIOD_NAMES[p]}
                </th>
              ))
            )}
          </tr>
          <tr className="border-b border-rule align-bottom leading-4.5">
            <th scope="col" className="pb-2 text-left font-medium">
              Way
            </th>
            {PERIODS.map((p) => (
              <Heads key={p} period={p} />
            ))}
          </tr>
        </thead>
        <tbody>
          {mix.ways.map((way, i) => {
            const picked = choice.way?.id === way.id
            return (
              <tr key={way.id} className="border-t border-border">
                <th scope="row" className="text-left font-normal">
                  <button
                    type="button"
                    aria-pressed={picked}
                    onClick={() =>
                      set({ way: way.id, parts: null, year: null })
                    }
                    className={cn(
                      "min-h-10 w-full rounded-sm py-1.5 text-left leading-4.5 underline decoration-pencil underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring",
                      picked && "font-semibold decoration-pen decoration-2"
                    )}
                  >
                    {way.name}
                  </button>
                </th>
                {PERIODS.map((p) => (
                  <Cells key={p} period={p} n={results[i][p]} />
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

function Heads({ period }: { period: Period }) {
  const head = "pb-2 pr-1.5 pl-1 text-right font-medium sm:pr-3 sm:pl-3"
  return (
    <>
      <th scope="col" className={cn(head, period === "final" && edge)}>
        Return
      </th>
      <th scope="col" className={cn(head, wide)}>
        Yearly swing
      </th>
      <th scope="col" className={head}>
        Largest fall, read weekly
      </th>
      <th scope="col" className={cn(head, wide)}>
        Worst year
      </th>
    </>
  )
}

function Cells({ n, period }: { n: Numbers; period: Period }) {
  return (
    <>
      <td className={cn(cell, gain(n.total), period === "final" && edge)}>
        {signedPercent(n.total)}
      </td>
      <td className={cn(cell, wide)}>{percent(n.swing)}</td>
      <td className={cell}>{percent(n.fall)}</td>
      <td className={cn(cell, wide)}>
        <span className="mr-2 text-sm text-muted-foreground">
          {n.worst_year[0]}
        </span>
        {signedPercent(n.worst_year[1])}
      </td>
    </>
  )
}
