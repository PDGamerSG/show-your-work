import { useEffect, useState } from "react"
import { AlertDialog } from "@base-ui/react/alert-dialog"
import {
  ChartCandlestickIcon,
  CheckIcon,
  ListIcon,
  PlusIcon,
  RotateCcwIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { START_MONEY } from "@/exchange/lib/fake"
import { MICRO } from "@/exchange/lib/market"
import {
  FIRST,
  modeOf,
  pathTo,
  sectionOf,
  TRADING,
  type Section,
} from "@/exchange/lib/modes"
import { addMoney, startAgain } from "@/exchange/lib/session"
import { cn } from "@/lib/utils"
import { Link } from "./link"
import { ModeSwitch } from "./mode-switch"

const extra = `$${(START_MONEY / MICRO).toLocaleString("en-US")}`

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
            icon: ListIcon,
            href: pathTo("/markets", mode),
            open: path.includes("/markets"),
          },
          {
            label: trades ? "Trade" : "Watch",
            icon: ChartCandlestickIcon,
            href: pathTo(`/trade/${FIRST[mode]}`, mode),
            open: path.includes("/trade"),
          },
        ]
  return (
    <header className="border-b border-border">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-3 py-3 max-sm:gap-x-1 sm:px-4">
        <ModeSwitch open={section} />
        {links.length > 0 && (
          <nav aria-label="Exchange" className="flex gap-1">
            {links.map(({ label, icon: Icon, href, open }) => (
              <Link
                key={href}
                href={href}
                aria-current={open ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center gap-2 rounded-lg px-3 text-base font-semibold transition-colors max-sm:gap-1.5 max-sm:px-2 max-sm:text-sm",
                  open
                    ? "bg-raised text-foreground"
                    : "text-muted-foreground hover:bg-raised/60 hover:text-foreground active:bg-raised"
                )}
              >
                <Icon aria-hidden="true" className="size-4.5" />
                {label}
              </Link>
            ))}
          </nav>
        )}
        {trades && (
          <div className="ml-auto flex gap-1 sm:gap-2">
            <AddMoney />
            <StartAgain />
          </div>
        )}
      </div>
      <p className="border-t border-border bg-panel px-3 py-1.5 text-sm leading-5 text-muted-foreground sm:px-4">
        <strong className="text-foreground">{ABOUT[section][0]}</strong>{" "}
        {ABOUT[section][1]}
      </p>
    </header>
  )
}

/** It answers in its own place, so nobody has to look for the balance to know that it worked. */
function AddMoney() {
  const [added, setAdded] = useState(0)
  useEffect(() => {
    if (!added) return
    const timer = setTimeout(() => setAdded(0), 1600)
    return () => clearTimeout(timer)
  }, [added])
  return (
    <Button
      variant="outline"
      className="px-3 max-sm:px-2.5 max-sm:text-sm"
      onClick={() => {
        addMoney()
        setAdded((n) => n + 1)
      }}
    >
      {added ? (
        <CheckIcon aria-hidden="true" className="text-for" />
      ) : (
        <PlusIcon aria-hidden="true" />
      )}
      <span aria-live="polite" className="text-left sm:min-w-22">
        {added ? (
          "Added"
        ) : (
          <>
            <span className="max-sm:sr-only">Add </span>
            {extra}
          </>
        )}
        <span className="sr-only"> of fake money</span>
      </span>
    </Button>
  )
}

function StartAgain() {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger render={<Button variant="ghost" className="px-3" />}>
        <RotateCcwIcon aria-hidden="true" />
        <span className="max-sm:sr-only">Start again</span>
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-black/60 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <AlertDialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[min(24rem,calc(100vw-2rem))] -translate-1/2 rounded-xl border border-input bg-popover p-5 shadow-2xl transition duration-150 outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
          <AlertDialog.Title className="text-lg leading-6">
            Start again?
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-muted-foreground">
            This clears your fake money, orders and trades. You get {extra} to
            start with.
          </AlertDialog.Description>
          <div className="mt-5 flex justify-end gap-2">
            <AlertDialog.Close render={<Button variant="outline" />}>
              Keep it
            </AlertDialog.Close>
            <AlertDialog.Close render={<Button />} onClick={startAgain}>
              Clear and start again
            </AlertDialog.Close>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
