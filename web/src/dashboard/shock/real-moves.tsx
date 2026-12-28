import { Button } from "@/components/ui/button"
import { date, signedPercent } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { RealMove, ShockFile } from "./data"
import { JUMPS, type Settings } from "./settings"
import { dollarMove } from "./sums"
import { moveTitle, nameOf } from "./words"

const sizeOf = (shock: RealMove, file: ShockFile) =>
  shock.currency === "USD"
    ? dollarMove(shock.moves)
    : shock.moves[file.currencies.indexOf(shock.currency)]

/** The largest moves on file. Each one brings what the other currencies did on those days. */
export function RealMoves({
  file,
  settings,
  choose,
}: {
  file: ShockFile
  settings: Settings
  choose: (id: string) => void
}) {
  const { base, own } = settings
  const changed = Object.keys(own).length > 0
  const picked = changed
    ? null
    : base.kind === "real"
      ? base.move.id
      : base.kind === "jumps"
        ? JUMPS
        : null
  const one = file.shocks.filter((s) => s.fixings === 1)
  const long = file.shocks.filter((s) => s.fixings > 1)
  const rows = one.map((shock, i) => ({
    name:
      shock.currency === "USD"
        ? `Dollar ${dollarMove(shock.moves) > 0 ? "up" : "down"}`
        : nameOf(shock.currency),
    cells: [shock, long[i]].filter(Boolean),
  }))
  const pressed = "border-pen bg-raised"
  return (
    <section aria-labelledby="real-moves">
      <h2 id="real-moves" className="text-lg leading-6">
        Start from a real move
      </h2>
      <p className="mt-1 text-sm leading-5 text-muted-foreground">
        The largest since {file.history.start.slice(0, 4)}, with what all nine
        currencies did then. Five fixings of moves come here in one step.
      </p>
      <table className="mt-3 w-full table-fixed text-sm">
        <thead>
          <tr className="text-left text-muted-foreground">
            <th scope="col" className="w-[34%] pb-1 font-normal">
              Largest for
            </th>
            <th scope="col" className="pb-1 text-right font-normal">
              One fixing
            </th>
            <th scope="col" className="pb-1 text-right font-normal">
              Five fixings
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ name, cells }) => (
            <tr key={cells[0].id} className="border-t border-border">
              <th
                scope="row"
                className="pr-1 text-left leading-4.5 font-medium"
              >
                {name}
              </th>
              {cells.map((shock) => {
                const size = sizeOf(shock, file)
                return (
                  <td key={shock.id} className="pl-1">
                    <button
                      type="button"
                      aria-pressed={picked === shock.id}
                      aria-label={`${moveTitle(shock)}, ${signedPercent(size)}`}
                      onClick={() => choose(shock.id)}
                      className={cn(
                        "flex min-h-10 w-full flex-wrap items-baseline justify-end gap-x-2 rounded-md border border-transparent px-1.5 py-0.5 text-right leading-4.5 tabular-nums transition-colors outline-none hover:border-input focus-visible:ring-2 focus-visible:ring-ring",
                        picked === shock.id && pressed
                      )}
                    >
                      <span
                        className={cn(
                          "w-full font-medium",
                          size > 0 ? "text-for" : "text-against"
                        )}
                      >
                        {signedPercent(size)}
                      </span>
                      <span className="w-full text-muted-foreground">
                        {date(shock.end)}
                      </span>
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <Button
        variant="outline"
        aria-pressed={picked === JUMPS}
        className={cn(
          "mt-3 h-auto w-full px-3 text-left font-medium whitespace-normal",
          picked === JUMPS && "border-pen text-pen hover:border-pen"
        )}
        onClick={() => choose(JUMPS)}
      >
        Every stress jump at once, against us
      </Button>
    </section>
  )
}
