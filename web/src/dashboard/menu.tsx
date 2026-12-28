import { useEffect, useRef, type ReactNode } from "react"
import { PlayIcon, type LucideIcon } from "lucide-react"
import { Logo } from "@/components/contents"
import { CHAPTERS, TOUR, type Chapter } from "@/lib/chapters"
import { iconOf } from "@/lib/icons"
import type { Period } from "@/lib/types"
import { cn } from "@/lib/utils"
import { hrefOf } from "./route"
import { useReading } from "./use-reading"
import { GUIDE, TOOLS, type View } from "./views"
import { warm } from "./warm"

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
  onNear,
  children,
}: {
  href: string
  icon: LucideIcon
  current?: boolean
  /** The pointer or the keyboard is on it, so a click may follow. */
  onNear?: () => void
  children: ReactNode
}) {
  return (
    <a
      href={href}
      data-slot="menu-item"
      onPointerEnter={onNear}
      onFocus={onNear}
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
    <div className="mt-5 sm:max-lg:mt-2 sm:max-lg:border-t sm:max-lg:border-border sm:max-lg:pt-2 lg:[@media(height<58rem)]:mt-1.5">
      <p className="px-2.5 pb-1.5 text-sm text-muted-foreground sm:max-lg:sr-only lg:[@media(height<58rem)]:pb-0.5">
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
        <Item
          href={hrefOf(GUIDE.id, period)}
          onNear={() => void warm(GUIDE.id, period)}
          icon={iconOf(GUIDE.id)}
          current={view === GUIDE}
        >
          Start<span className="sm:max-lg:sr-only"> here</span>
        </Item>
        <Group title="Tools">
          {TOOLS.map((v) => (
            <li key={v.id}>
              <Item
                href={v.id === "exchange" ? "#/exchange" : hrefOf(v.id, period)}
                onNear={() => void warm(v.id, period)}
                icon={iconOf(v.id)}
                current={v === view}
              >
                {v.id === "exchange" ? (
                  <Name first="Practice" last="exchange" />
                ) : (
                  v.name
                )}
              </Item>
            </li>
          ))}
        </Group>
        <Group title="The test">
          {CHAPTERS.map((c) => (
            <li key={c.id}>
              <Item
                href={`#${c.id}`}
                onNear={() => void warm(c.id, period)}
                icon={iconOf(c.id)}
                current={c === chapter}
              >
                {c.name}
              </Item>
              {c === chapter && c.sections.length > 1 && (
                <ul className="my-1 grid gap-0.5 pl-4 sm:max-lg:hidden">
                  {c.sections.map(([id, name]) => {
                    const Icon = iconOf(id)
                    return (
                      <li key={id}>
                        <a
                          href={`#${id}`}
                          data-slot="menu-section"
                          aria-current={id === reading ? "location" : undefined}
                          className={cn(
                            "flex min-h-8 items-center gap-2 rounded-lg px-2.5 text-sm font-medium transition-colors active:bg-raised max-lg:min-h-10 pointer-coarse:min-h-10 lg:pointer-fine:[@media(height<58rem)]:min-h-6.5",
                            id === reading
                              ? "bg-series/14 text-foreground"
                              : "text-muted-foreground hover:bg-raised/60 hover:text-foreground"
                          )}
                        >
                          <Icon
                            aria-hidden="true"
                            className={cn(
                              "size-4 shrink-0",
                              id === reading && "text-series"
                            )}
                          />
                          {name}
                        </a>
                      </li>
                    )
                  })}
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
