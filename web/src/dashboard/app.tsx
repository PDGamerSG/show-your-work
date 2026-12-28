import { Component, Suspense, useEffect, useRef, type ReactNode } from "react"
import { MotionConfig } from "motion/react"
import { Logo } from "@/components/contents"
import { PERIOD_NAMES } from "@/components/footer"
import { Failed } from "@/components/states"
import { Skeleton } from "@/components/ui/skeleton"
import type { Period } from "@/lib/types"
import { cn } from "@/lib/utils"
import { hrefOf, sectionHref, useRoute } from "./route"
import { VIEWS } from "./views"

const PERIODS: Period[] = ["development", "final"]

export function Dashboard() {
  const { view, period, params, setParams } = useRoute()
  const heading = useRef<HTMLHeadingElement>(null)
  const opened = useRef(view.id)

  // A new view starts at its top, and a screen reader hears its name.
  useEffect(() => {
    if (opened.current === view.id) return
    opened.current = view.id
    window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [view.id])

  return (
    <MotionConfig reducedMotion="user">
      <title>{`${view.name} · TradeMaster`}</title>
      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="mx-auto flex h-13 max-w-[100rem] items-center justify-between gap-4 px-4 sm:px-6">
          <a
            href="../"
            className="flex min-h-10 items-center gap-2 text-base font-semibold whitespace-nowrap no-underline!"
          >
            <Logo />
            TradeMaster
          </a>
          <p className="text-right text-sm leading-4 text-muted-foreground">
            Past data only. Not advice.
          </p>
        </div>
        <nav aria-label="Dashboard" className="border-t border-border">
          <ul className="mx-auto flex max-w-[100rem] px-2 max-sm:justify-between sm:gap-1 sm:px-4">
            {VIEWS.map((v) => (
              <li key={v.id}>
                <a
                  href={hrefOf(v.id, period)}
                  aria-current={v === view ? "page" : undefined}
                  className={cn(
                    "relative flex h-11 items-center px-2 text-base font-medium no-underline! transition-colors after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 max-[24rem]:px-1.5 max-[24rem]:text-sm sm:px-3 sm:after:inset-x-3",
                    v === view
                      ? "text-foreground after:bg-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {v.name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main className="mx-auto max-w-[100rem] px-4 pt-6 pb-16 sm:px-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div>
            <h1
              ref={heading}
              tabIndex={-1}
              className="text-2xl leading-tight outline-none sm:text-[2rem]"
            >
              {view.what}
            </h1>
          </div>
          {view.usesPeriod && (
            <nav aria-label="Years" className="flex gap-1">
              {PERIODS.map((p) => (
                <a
                  key={p}
                  href={hrefOf(view.id, p)}
                  aria-current={p === period ? "true" : undefined}
                  className={cn(
                    "flex min-h-10 items-center rounded-lg border px-3 text-base no-underline!",
                    p === period
                      ? "border-foreground bg-foreground text-background"
                      : "border-border text-muted-foreground hover:border-input hover:text-foreground"
                  )}
                >
                  {PERIOD_NAMES[p]}
                </a>
              ))}
            </nav>
          )}
        </div>
        <Guard key={view.id}>
          <Suspense
            fallback={
              <div role="status">
                <span className="sr-only">Loading {view.name}</span>
                <Skeleton className="h-[70svh] w-full" />
              </div>
            }
          >
            <view.Screen
              key={period}
              period={period}
              params={params}
              setParams={setParams}
            />
          </Suspense>
        </Guard>
      </main>
      <footer className="border-t border-border">
        <p className="mx-auto max-w-[100rem] px-4 py-6 text-base leading-6 text-muted-foreground sm:px-6">
          Everything here uses past or made-up data and places no order. The{" "}
          <a href={sectionHref("results")}>final test</a> ran once. Every tool
          on this page was made after it and changed no rule, trade or verdict.
        </p>
      </footer>
    </MotionConfig>
  )
}

/** One broken view leaves the others alone. */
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
