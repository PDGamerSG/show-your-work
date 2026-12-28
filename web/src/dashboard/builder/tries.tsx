import { useMemo } from "react"
import { count, percent, signedPercent } from "@/lib/format"
import { cn } from "@/lib/utils"
import { gain } from "./facts-table"
import { LuckChart } from "./luck-chart"
import { luckOf, spreadOf } from "./luck"
import { YEAR } from "./factors"
import type { Pack } from "./pack"
import { Panel } from "./parts"
import { bestOf, type Session, type Try } from "./session"
import { readSettings } from "./settings"
import { describe, luckSentences, luckTitle, NO_STORAGE, score } from "./words"

/** The list draws no more rows than this. The count and the chart use all of them. */
const SHOWN = 100

export function Tries({
  session,
  pack,
  current,
  onOpen,
}: {
  session: Session
  pack: Pack
  current: string
  onOpen: (key: string) => void
}) {
  const { tries, locked } = session
  const [first, stop] = pack.periods.development
  const days = stop - first
  const best = bestOf(tries)
  const luck = luckOf(tries.length, days)
  const after = tries.filter((t) => t.after).length
  return (
    <Panel
      id="tries"
      title={tries.length ? luckTitle(luck) : "No tries so far"}
      aside={
        locked !== null
          ? `${count(after)} after looking at the final years`
          : "Counted in this tab until you close it"
      }
    >
      <p className="mt-1 min-h-11 text-base leading-5.5">
        {best
          ? luckSentences(luck, best, spreadOf(days))
          : "Every different system that trades counts as one try."}
      </p>
      {!session.kept && (
        <p className="mt-2 text-base leading-5.5">{NO_STORAGE}</p>
      )}
      <div className="mt-4 grid gap-x-8 gap-y-5 roomy:grid-cols-2">
        <div className="min-w-0">
          <ul className="mb-2 flex flex-wrap gap-x-5 text-sm leading-6 text-muted-foreground">
            <li className="flex items-center gap-2">
              <svg viewBox="0 0 10 10" aria-hidden="true" className="size-2.5">
                <circle cx="5" cy="5" r="5" fill="var(--pen)" />
              </svg>
              Your tries, in order
            </li>
            {after > 0 && (
              <li className="flex items-center gap-2">
                <svg
                  viewBox="0 0 10 10"
                  aria-hidden="true"
                  className="size-2.5"
                >
                  <circle
                    cx="5"
                    cy="5"
                    r="4"
                    fill="none"
                    stroke="var(--pen)"
                    strokeWidth="2"
                  />
                </svg>
                Made after looking
              </li>
            )}
            <li className="flex items-center gap-2">
              <svg viewBox="0 0 20 8" aria-hidden="true" className="h-2 w-5">
                <path
                  d="M0 4H20"
                  stroke="var(--foreground)"
                  strokeWidth="1.75"
                  strokeDasharray="5 4"
                />
              </svg>
              Best of that many by luck
            </li>
          </ul>
          <LuckChart tries={tries} days={days} />
        </div>
        <List tries={tries} {...{ pack, current, onOpen, best }} />
      </div>
      <div className="mt-4 max-w-[46rem] space-y-2 text-base leading-5.5 text-muted-foreground">
        <p>
          Even with no skill, some systems score well by luck. The more you try,
          the better the best of them looks, so the mark rises with every try.
        </p>
        <details>
          <summary className="min-h-10 cursor-pointer py-2 text-foreground">
            How the mark is worked out
          </summary>
          <p className="mt-1">
            A system with no skill has a true score of 0. Over{" "}
            {count(days / YEAR)} years, about two in three such systems still
            score within {spreadOf(days).toFixed(2)} of 0. The mark is the
            expected best score among as many of them as you have tried. The
            idea is from the deflated Sharpe ratio of Bailey and Lopez de Prado.
          </p>
          <p className="mt-2">
            It treats every try as independent. Yours are not: many are close
            copies, and copies give luck fewer chances. It also leaves out
            costs, and costs lower the score of a lucky system. So the mark is
            usually hard to pass. A system that never trades is not counted, and
            two systems with the same trades count once.
          </p>
        </details>
      </div>
    </Panel>
  )
}

function List({
  tries,
  pack,
  current,
  best,
  onOpen,
}: {
  tries: Try[]
  pack: Pack
  current: string
  best: Try | null
  onOpen: (key: string) => void
}) {
  const rows = useMemo(
    () =>
      tries
        .map((t, i) => ({ t, n: i + 1 }))
        .slice(-SHOWN)
        .reverse()
        .map((row) => ({
          ...row,
          name: describe(
            readSettings(
              new URLSearchParams(row.t.key),
              pack.ours,
              pack.currencies
            ),
            pack
          ),
        })),
    [tries, pack]
  )
  const cell = "h-11 pl-3 text-right whitespace-nowrap"
  return (
    <div
      role="region"
      aria-label="List of tries"
      tabIndex={0}
      className="relative max-h-80 overflow-auto border-t border-border outline-none focus-visible:ring-2 focus-visible:ring-ring roomy:h-68"
    >
      <table className="w-full text-base">
        <thead className="sticky top-0 z-10 bg-panel text-sm">
          <tr className="h-9">
            <th scope="col" className="w-8 text-left font-medium">
              Try
            </th>
            <th scope="col" className="pl-2 text-left font-medium">
              System
            </th>
            <th scope="col" className="pl-3 text-right font-medium">
              Score
            </th>
            <th scope="col" className="pl-3 text-right font-medium">
              Return
            </th>
            <th
              scope="col"
              className="hidden pl-3 text-right font-medium sm:table-cell"
            >
              Fall
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ t, n, name }) => (
            <tr
              key={t.key}
              className={cn(
                "border-t border-border",
                t.key === current && "bg-raised"
              )}
            >
              <td className="text-muted-foreground">{n}</td>
              <td className="py-1 pl-2">
                <button
                  type="button"
                  aria-current={t.key === current ? "true" : undefined}
                  aria-label={`Show try ${n}: ${name}`}
                  onClick={() => onOpen(t.key)}
                  className="min-h-10 cursor-pointer text-left leading-5 underline decoration-pencil underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="line-clamp-2">{name}</span>
                </button>
                {t.after && (
                  <span className="block pb-1 text-sm leading-4 text-muted-foreground">
                    After looking
                  </span>
                )}
              </td>
              <td className={cn(cell, t === best && "font-semibold")}>
                {score(t.score)}
                {t === best && (
                  <span className="block text-sm leading-4 font-normal text-muted-foreground">
                    best
                  </span>
                )}
              </td>
              <td className={cn(cell, gain(t.totalReturn))}>
                {signedPercent(t.totalReturn)}
              </td>
              <td className={cn(cell, "hidden sm:table-cell")}>
                {percent(t.largestFall)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {tries.length > SHOWN && (
        <p className="py-2 text-sm text-muted-foreground">
          The latest {SHOWN} of {count(tries.length)}.
        </p>
      )}
    </div>
  )
}
