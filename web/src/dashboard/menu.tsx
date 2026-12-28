import { useEffect, useRef, type ReactNode } from "react"
import {
  ArrowLeftRightIcon,
  BookOpenIcon,
  ChartLineIcon,
  FlaskConicalIcon,
  LayersIcon,
  LayoutDashboardIcon,
  ListChecksIcon,
  PlayIcon,
  ReceiptTextIcon,
  ScanSearchIcon,
  ShieldAlertIcon,
  SlidersHorizontalIcon,
  SquareStackIcon,
  VoteIcon,
  ZapIcon,
  type LucideIcon,
} from "lucide-react"
import { Logo } from "@/components/contents"
import { CHAPTERS, TOUR, type Chapter } from "@/lib/chapters"
import type { Period } from "@/lib/types"
import { cn } from "@/lib/utils"
import { hrefOf } from "./route"
import { useReading } from "./use-reading"
import { VIEWS, type View } from "./views"

const ICONS: Record<string, LucideIcon> = {
  overview: LayoutDashboardIcon,
  trades: ReceiptTextIcon,
  builder: SlidersHorizontalIcon,
  shock: ZapIcon,
  mix: LayersIcon,
  five: VoteIcon,
  decisions: ListChecksIcon,
  result: ChartLineIcon,
  risks: ShieldAlertIcon,
  checks: ScanSearchIcon,
  lab: FlaskConicalIcon,
  book: BookOpenIcon,
}

export function Brand() {
  return (
    <a
      href="../"
      data-slot="brand"
      className="flex min-h-10 w-fit items-center gap-2.5 text-lg font-semibold tracking-tight whitespace-nowrap sm:max-lg:w-full sm:max-lg:justify-center"
    >
      <Logo />
      <span className="sm:max-lg:sr-only">TradeMaster</span>
    </a>
  )
}

function Item({
  href,
  icon: Icon,
  current = false,
  children,
}: {
  href: string
  icon: LucideIcon
  current?: boolean
  children: ReactNode
}) {
  return (
    <a
      href={href}
      data-slot="menu-item"
      aria-current={current ? "page" : undefined}
      className={cn(
        "flex h-11 items-center gap-2.5 rounded-lg px-2.5 text-base font-medium transition-colors active:bg-raised sm:max-lg:h-12 sm:max-lg:flex-col sm:max-lg:justify-center sm:max-lg:gap-0.5 sm:max-lg:px-0 sm:max-lg:text-[0.6875rem] sm:max-lg:leading-4 lg:pointer-fine:h-9 sm:max-lg:[@media(height<54rem)]:h-11 lg:pointer-fine:[@media(height<58rem)]:h-8",
        current
          ? "bg-raised text-foreground"
          : "text-muted-foreground hover:bg-raised/60 hover:text-foreground"
      )}
    >
      <Icon aria-hidden="true" className="size-4.5 shrink-0" />
      <span>{children}</span>
    </a>
  )
}

/** The small menu has room for one word. */
function Name({ first, last }: { first: string; last: string }) {
  return (
    <>
      <span className="sm:max-lg:hidden">{first} </span>
      <span className="inline-block sm:max-lg:first-letter:uppercase">
        {last}
      </span>
    </>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-5 first:mt-1 sm:max-lg:mt-2 sm:max-lg:border-t sm:max-lg:border-border sm:max-lg:pt-2 sm:max-lg:first:border-t-0 lg:[@media(height<58rem)]:mt-3">
      <p className="px-2.5 pb-1.5 text-sm text-muted-foreground sm:max-lg:sr-only">
        {title}
      </p>
      <ul className="grid gap-0.5">{children}</ul>
    </div>
  )
}

/** Everything on the site, in one list. The open part shows its sections under it. */
export function Menu({
  view,
  chapter,
  period,
}: {
  view: View | undefined
  chapter: Chapter | undefined
  period: Period
}) {
  const reading = useReading(chapter)
  const list = useRef<HTMLElement>(null)

  // On a short screen the menu scrolls. Keep the open part in view.
  useEffect(() => {
    const here = list.current
    const item = here?.querySelector(
      '[aria-current="location"], [aria-current="page"]:not(:has(~ ul))'
    )
    if (!here || !item) return
    const box = here.getBoundingClientRect()
    const { top, bottom } = item.getBoundingClientRect()
    if (bottom > box.bottom - 24) here.scrollTop += bottom - box.bottom + 24
    else if (top < box.top) here.scrollTop += top - box.top
  }, [view, chapter, reading])

  return (
    <>
      <nav
        ref={list}
        aria-label="Dashboard"
        className="min-h-0 grow overflow-y-auto overscroll-contain [mask-image:linear-gradient(#000_calc(100%-1.25rem),transparent)] px-3 pb-4 sm:max-lg:px-1.5"
      >
        <Group title="Tools">
          {VIEWS.map((v) => (
            <li key={v.id}>
              <Item
                href={hrefOf(v.id, period)}
                icon={ICONS[v.id] ?? SquareStackIcon}
                current={v === view}
              >
                {v.name}
              </Item>
            </li>
          ))}
          <li>
            <Item href="../exchange/" icon={ArrowLeftRightIcon}>
              <Name first="Practice" last="exchange" />
            </Item>
          </li>
        </Group>
        <Group title="The test">
          {CHAPTERS.map((c) => (
            <li key={c.id}>
              <Item
                href={`#${c.id}`}
                icon={ICONS[c.id]}
                current={c === chapter}
              >
                {c.name}
              </Item>
              {c === chapter && c.sections.length > 1 && (
                <ul className="my-1 ml-4.75 border-l border-border sm:max-lg:hidden">
                  {c.sections.map(([id, name]) => (
                    <li key={id}>
                      <a
                        href={`#${id}`}
                        data-slot="menu-section"
                        aria-current={id === reading ? "location" : undefined}
                        className={cn(
                          "-ml-px flex min-h-7.5 items-center border-l pl-4.5 text-sm transition-colors max-lg:min-h-10 pointer-coarse:min-h-10 lg:pointer-fine:[@media(height<58rem)]:min-h-7",
                          id === reading
                            ? "border-foreground text-foreground"
                            : "border-transparent text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {name}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </Group>
      </nav>
      <div className="border-t border-border px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] sm:max-lg:px-1.5">
        <Item href={`#${TOUR}`} icon={PlayIcon}>
          <Name first="One-minute" last="tour" />
        </Item>
        <p className="px-2.5 pt-1.5 text-sm text-muted-foreground sm:max-lg:hidden">
          Past data only. Not advice.
        </p>
      </div>
    </>
  )
}
