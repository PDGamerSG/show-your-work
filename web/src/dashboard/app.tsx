import {
  Component,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { MenuIcon } from "lucide-react"
import { MotionConfig } from "motion/react"
import { Footer, PERIOD_NAMES } from "@/components/footer"
import { Loader } from "@/components/loader"
import { SampleNote } from "@/components/sample-note"
import { Failed, Nothing } from "@/components/states"
import { Tour } from "@/components/tour"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { useChapter, type Chapter } from "@/lib/chapters"
import { load } from "@/lib/data"
import type { Index, Period } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { useDayLink } from "@/lib/use-day-link"
import { cn } from "@/lib/utils"
import { Chapters } from "./chapters"
import { Brand, Menu } from "./menu"
import { inYears, sectionHref, useRoute } from "./route"
import { GUIDE, type View } from "./views"

export function Dashboard() {
  const index = useData("index", load.index)
  return (
    <MotionConfig reducedMotion="user">
      {index.status === "ready" && index.data.sample && <SampleNote />}
      {index.status === "ready" && index.data.periods.length > 0 ? (
        <Desk index={index.data} />
      ) : (
        <main className="shell py-20">
          {index.status === "loading" && <Loading what="the dashboard" />}
          {index.status === "error" && (
            <Failed error={index.error} retry={index.retry} />
          )}
          {index.status === "ready" && (
            <Nothing title="No results yet">
              Run "showwork web" to write the data this page reads.
            </Nothing>
          )}
        </main>
      )}
    </MotionConfig>
  )
}

/** The side menu, and beside it one tool or one part of the test. */
function Desk({ index }: { index: Index }) {
  const route = useRoute()
  const { open: chapter, step, visit, closeTour } = useChapter()
  const { period: years, setPeriod, choice, choose } = useDayLink(index)
  const view = chapter ? undefined : route.view
  const period = view && !view.whole ? route.period : years
  const heading = useRef<HTMLHeadingElement>(null)

  // Once opened, the parts of the test stay, so that a visit to a tool loses no answers.
  const [read, setRead] = useState(false)
  if (chapter && !read) setRead(true)

  // A new page starts at its top, and a screen reader hears its name.
  const page = (chapter ?? route.view).id
  const shown = useRef(page)
  useEffect(() => {
    if (shown.current === page) return
    shown.current = page
    if (view) window.scrollTo({ top: 0, behavior: "instant" })
    if (view || location.hash === "#" + page)
      heading.current?.focus({ preventScroll: true })
  }, [page, view])

  const show = (next: Period) => {
    if (view) window.location.hash = inYears(view.id, next, route.params)
    else setPeriod(next)
  }
  const menu = <Menu view={view} chapter={chapter} period={period} />
  const hasYears = view ? view.usesPeriod : !chapter?.allYears

  return (
    <div className="pl-(--side) print:pl-0">
      <title>{`${(chapter ?? route.view).name} · TradeMaster`}</title>
      <a
        href="#content"
        onClick={(event) => {
          event.preventDefault()
          const first = view?.whole
            ? document.querySelector<HTMLElement>("header a")
            : heading.current
          first?.focus()
        }}
        className="sr-only z-40 rounded-lg bg-foreground px-4 py-2 text-background focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip the menu
      </a>
      <aside className="fixed inset-y-0 left-0 z-30 flex w-(--side) flex-col border-r border-border bg-panel/60 max-sm:hidden print:hidden">
        <div className="px-5.5 py-3 max-lg:px-0 lg:[@media(height<58rem)]:pt-2 lg:[@media(height<58rem)]:pb-1">
          <Brand />
        </div>
        {menu}
      </aside>
      <PhoneBar>{menu}</PhoneBar>
      {view?.whole && (
        <Guard key={view.id}>
          <Suspense fallback={<Loading what={view.name.toLowerCase()} />}>
            <view.Screen
              period={period}
              params={route.params}
              setParams={route.setParams}
            />
          </Suspense>
        </Guard>
      )}
      <main
        hidden={view?.whole}
        className="mx-auto min-h-svh max-w-[100rem] px-4 pt-6 sm:px-6 lg:pt-8"
      >
        <header
          id={page}
          className="mb-5 flex scroll-mt-10 flex-wrap items-center justify-between gap-x-6 gap-y-4 sm:min-h-12"
        >
          <h1
            ref={heading}
            tabIndex={-1}
            className="text-2xl leading-tight outline-none sm:text-[1.75rem] xl:text-[2rem]"
          >
            {titleOf(view, chapter)}
          </h1>
          {hasYears && index.periods.length > 1 && (
            <Years periods={index.periods} period={period} show={show} />
          )}
        </header>
        {view && !view.whole && (
          <Guard key={view.id}>
            <Suspense fallback={<Loading what={view.name.toLowerCase()} />}>
              <view.Screen
                key={period}
                period={period}
                params={route.params}
                setParams={route.setParams}
              />
            </Suspense>
            {view !== GUIDE && (
              <p className="mt-12 max-w-[60rem] text-muted-foreground">
                Every tool here uses past or made-up data and places no order.
                The <a href={sectionHref("results")}>final test</a> ran once.
                These tools were made after it and changed no rule, trade or
                verdict.
              </p>
            )}
          </Guard>
        )}
        {read && (
          <Guard key="chapters">
            <Chapters
              open={chapter}
              period={years}
              other={index.periods.find((p) => p !== years)}
              choice={choice}
              choose={choose}
              setPeriod={setPeriod}
            />
          </Guard>
        )}
      </main>
      {!view?.whole && <Footer index={index} period={period} onPeriod={show} />}
      {step >= 0 && <Tour step={step} visit={visit} close={closeTour} />}
    </div>
  )
}

const titleOf = (view: View | undefined, chapter: Chapter | undefined) =>
  view ? view.what : chapter?.question

const Loading = ({ what }: { what: string }) => (
  <Loader what={what} className="h-[70svh] w-full" />
)

/** On a phone the menu waits behind a button. */
function PhoneBar({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="sticky top-0 z-30 flex h-(--bar) items-center gap-2 border-b border-border bg-background px-2 sm:hidden print:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger
          render={<Button variant="ghost" className="gap-2 px-2.5" />}
        >
          <MenuIcon aria-hidden="true" className="size-5" />
          Menu
        </SheetTrigger>
        <SheetContent
          side="left"
          className="gap-0 bg-background"
          // A link closes the menu, also a link to the page that is open.
          onClick={(event) => {
            if ((event.target as Element).closest("a")) setOpen(false)
          }}
        >
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <div className="px-5.5 py-2">
            <Brand />
          </div>
          {children}
        </SheetContent>
      </Sheet>
      <Brand />
    </div>
  )
}

function Years({
  periods,
  period,
  show,
}: {
  periods: Period[]
  period: Period
  show: (period: Period) => void
}) {
  const summaries = useData(`summaries/${periods.join()}`, () =>
    Promise.all(periods.map(load.summary))
  )
  const yearsOf = (i: number) => {
    const s = summaries.status === "ready" ? summaries.data[i] : null
    return s && `${s.start.slice(0, 4)} to ${s.end.slice(0, 4)}`
  }
  return (
    <div role="group" aria-label="Years" className="flex gap-1">
      {periods.map((p, i) => (
        <button
          key={p}
          type="button"
          aria-pressed={p === period}
          onClick={() => show(p)}
          className={cn(
            "min-h-12 cursor-pointer rounded-lg border px-3 py-1 text-left text-base leading-5 transition-colors",
            p === period
              ? "border-foreground bg-foreground text-background"
              : "border-border text-muted-foreground hover:border-input hover:text-foreground"
          )}
        >
          {PERIOD_NAMES[p]}{" "}
          {/* The space is kept, so the switch does not grow when the years arrive. */}
          <span className="block min-h-4.5 min-w-20 text-sm leading-4.5">
            {yearsOf(i)}
          </span>
        </button>
      ))}
    </div>
  )
}

/** One broken page leaves the others alone. */
class Guard extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    return this.state.error ? (
      <Failed error={this.state.error} retry={() => location.reload()} />
    ) : (
      this.props.children
    )
  }
}
