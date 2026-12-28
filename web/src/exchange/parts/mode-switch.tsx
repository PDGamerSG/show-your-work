import { FIRST, pathTo, type Section } from "@/exchange/lib/modes"
import { Link } from "./link"

const SECTIONS: { id: Section; name: string; about: string; href: string }[] = [
  {
    id: "dummy",
    name: "Simulated",
    about: "Trade here",
    href: pathTo(`/trade/${FIRST.dummy}`, "dummy"),
  },
  { id: "past", name: "Historical", about: "2005 to 2026", href: "/past/JPY" },
  {
    id: "live",
    name: "Latest",
    about: "Watch only",
    href: pathTo(`/trade/${FIRST.live}`, "live"),
  },
]

/** The three sections of the page. Each opens with its own market. */
export const ModeSwitch = ({ open }: { open: Section }) => (
  <nav
    aria-label="Which prices"
    className="grid grid-cols-3 gap-1 rounded-xl bg-foreground/5 p-1 max-sm:w-full"
  >
    {SECTIONS.map(({ id, name, about, href }) => (
      <Link
        key={id}
        href={href}
        aria-current={id === open ? "page" : undefined}
        className={`flex min-h-10 flex-col items-center justify-center rounded-lg px-3 leading-tight whitespace-nowrap transition-colors sm:min-h-9 sm:flex-row sm:gap-2 ${
          id === open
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
