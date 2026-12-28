import { FIRST, pathTo, type Mode } from "@/exchange/lib/modes"
import { Link } from "./link"

const HALVES: { mode: Mode; name: string; about: string }[] = [
  { mode: "dummy", name: "Dummy data", about: "Trade here" },
  { mode: "live", name: "Live data", about: "Watch only" },
]

/** The two halves of the page. Each opens with its own market. */
export function ModeSwitch({ open }: { open: Mode }) {
  return (
    <nav
      aria-label="Which prices"
      className="grid grid-cols-2 gap-1 rounded-xl bg-foreground/5 p-1"
    >
      {HALVES.map(({ mode, name, about }) => (
        <Link
          key={mode}
          href={pathTo(`/trade/${FIRST[mode]}`, mode)}
          aria-current={mode === open ? "page" : undefined}
          className={`flex min-h-9 flex-col items-center justify-center rounded-lg px-3 leading-tight whitespace-nowrap transition-colors sm:flex-row sm:gap-2 ${
            mode === open
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <span className="text-sm font-semibold">{name}</span>
          <span className="text-[0.6875rem]">{about}</span>
        </Link>
      ))}
    </nav>
  )
}
