import type { ReactNode } from "react"
import { ArrowRightIcon } from "lucide-react"
import { CHAPTERS, HOME, type Chapter } from "@/lib/chapters"
import { cn } from "@/lib/utils"

/** The bar that stays at the top. On a phone only the chapters stay. */
export function TopBar({
  open,
  children,
}: {
  open: Chapter
  children: ReactNode
}) {
  return (
    <div className="sticky -top-13 z-20 border-b border-border bg-background lg:top-0 print:hidden">
      <div className="shell grid grid-cols-[auto_1fr] items-center gap-x-3 sm:gap-x-10 lg:h-(--bar) lg:grid-cols-[auto_1fr_auto]">
        <h1 className="text-lg whitespace-nowrap max-sm:text-base">
          <a
            href={`#${HOME.id}`}
            className="flex h-13 w-fit items-center gap-2 no-underline! sm:gap-2.5 [@media(max-width:22rem)]:[&_svg]:hidden"
          >
            <Logo />
            TradeMaster
          </a>
        </h1>
        <div className="text-right text-sm leading-5 text-muted-foreground lg:order-last">
          {children}
        </div>
        <nav aria-label="Contents" className="max-lg:col-span-2">
          <ul className="flex max-lg:-mx-2 max-lg:justify-between max-[28rem]:-mx-1 sm:gap-1 max-lg:sm:justify-start">
            {CHAPTERS.filter((c) => c !== HOME).map((chapter) => (
              <li key={chapter.id}>
                <a
                  href={`#${chapter.id}`}
                  aria-current={chapter === open ? "true" : undefined}
                  className={cn(
                    "relative flex h-(--bar) items-center px-2 text-[clamp(0.8125rem,4vw,0.9375rem)] font-medium no-underline! transition-colors after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 max-[28rem]:px-0.5 max-[28rem]:after:inset-x-0.5 sm:px-3 sm:after:inset-x-3",
                    chapter === open
                      ? "text-foreground after:bg-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {chapter.name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  )
}

/** Six bars. One is real. */
export function Logo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6">
      {[9, 14, 6, 18, 11].map((height, i) => (
        <rect
          key={i}
          x={1 + i * 4.75}
          y={(24 - height) / 2}
          width="3"
          height={height}
          rx="1"
          fill={i === 3 ? "var(--foreground)" : "var(--pencil)"}
        />
      ))}
    </svg>
  )
}

/** The sections of the open chapter. */
export function Contents({ open }: { open: Chapter }) {
  return (
    <nav aria-label="Sections">
      <ul className="flex flex-wrap gap-2">
        {open.sections.map(([id, name]) => (
          <li key={id}>
            <a
              href={`#${id}`}
              className="flex min-h-9 items-center rounded-lg border border-border bg-panel px-3 text-base text-muted-foreground no-underline! transition-colors hover:border-input hover:text-foreground"
            >
              {name}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** At the end of a chapter: where to read on. */
export function NextChapter({ after }: { after: Chapter }) {
  const next = CHAPTERS[CHAPTERS.indexOf(after) + 1]
  if (!next || after === HOME) return null
  return (
    <a
      href={`#${next.id}`}
      className="panel group mt-4 flex items-center justify-between gap-6 px-4 py-8 no-underline! transition-colors hover:border-input sm:px-8 lg:mt-5 lg:px-12"
    >
      <span>
        <span className="block text-base text-muted-foreground">
          Next: {next.name}
        </span>
        <span className="mt-1 block text-2xl leading-tight font-semibold tracking-tight">
          {next.question}
        </span>
      </span>
      <ArrowRightIcon
        aria-hidden="true"
        className="size-6 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none"
      />
    </a>
  )
}
