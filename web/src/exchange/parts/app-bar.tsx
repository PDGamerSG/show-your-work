import { useState } from "react"
import { MICRO } from "@/exchange/lib/market"
import {
  FIRST,
  modeOf,
  pathTo,
  sectionOf,
  TRADING,
  type Section,
} from "@/exchange/lib/modes"
import { START_MONEY } from "@/exchange/lib/fake"
import { addMoney, startAgain } from "@/exchange/lib/session"
import { Link } from "./link"
import { ModeSwitch } from "./mode-switch"
import { ThemeToggle } from "./theme-toggle"

const extra = `$${(START_MONEY / MICRO).toLocaleString("en-US")}`
const quiet =
  "h-9 rounded-lg border border-border px-3 text-xs font-medium whitespace-nowrap transition-colors hover:bg-foreground/5"

const ABOUT: Record<Section, [title: string, text: string]> = {
  dummy: [
    "Simulated prices, fake money.",
    "Every price here is made up. Trade and see what happens. Not advice.",
  ],
  past: [
    "Real past prices, one a day.",
    "From the European Central Bank. These are the prices our test used.",
  ],
  live: [
    "Live prices, to watch only.",
    "From Backpack Exchange, which we are not part of. Our system and its test never use them. Fake trading on live prices can be added later.",
  ],
}

export function AppBar({ path }: { path: string }) {
  const [asking, setAsking] = useState(false)
  const mode = modeOf(path)
  const section = sectionOf(path)
  const trades = section !== "past" && TRADING[mode]
  // The historical section has one screen, with its currencies on it.
  const links =
    section === "past"
      ? []
      : [
          {
            label: "Markets",
            href: pathTo("/markets", mode),
            open: path.includes("/markets"),
          },
          {
            label: trades ? "Trade" : "Watch",
            href: pathTo(`/trade/${FIRST[mode]}`, mode),
            open: path.includes("/trade"),
          },
        ]
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-3 px-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-4 lg:gap-7">
          <a
            href="../dashboard/#book"
            data-slot="link"
            className="text-xs whitespace-nowrap text-muted-foreground hover:text-foreground"
          >
            ←<span className="max-sm:sr-only"> Dashboard</span>
          </a>
          <strong className="text-base tracking-tight whitespace-nowrap max-[26rem]:hidden">
            Practice exchange
          </strong>
          <nav aria-label="Exchange" className="flex gap-4">
            {links.map(({ label, href, open }) => (
              <Link
                key={href}
                href={href}
                aria-current={open ? "page" : undefined}
                className={`relative flex h-14 items-center text-sm ${open ? "font-semibold after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          {trades && (
            <>
              <button
                type="button"
                className={quiet}
                onClick={addMoney}
                aria-label={`Add ${extra} of fake money`}
              >
                + {extra}
                <span className="max-md:hidden"> fake</span>
              </button>
              <button
                type="button"
                className={`${quiet} max-sm:hidden`}
                onClick={() => setAsking(true)}
              >
                Start again
              </button>
            </>
          )}
          <ThemeToggle />
        </div>
      </div>
      {asking && (
        <div
          role="alertdialog"
          aria-label="Start again"
          className="bg-elevated absolute top-[calc(100%+8px)] right-4 w-[min(20rem,calc(100vw-2rem))] rounded-xl border border-border p-4 text-sm shadow-xl"
        >
          <p>This clears your fake money, orders and trades.</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              autoFocus
              className={quiet}
              onClick={() => {
                startAgain()
                setAsking(false)
              }}
            >
              Clear and start again
            </button>
            <button
              type="button"
              className={quiet}
              onClick={() => setAsking(false)}
            >
              Keep it
            </button>
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 border-t border-border bg-raised px-3 py-1.5">
        <ModeSwitch open={section} />
        <p className="max-w-2xl text-xs leading-4 text-muted-foreground max-sm:text-center">
          <strong className="text-foreground">{ABOUT[section][0]}</strong>{" "}
          {ABOUT[section][1]}
        </p>
      </div>
    </header>
  )
}
