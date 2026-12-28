import { ArrowRightIcon } from "lucide-react"
import { CHAPTERS, type Chapter } from "@/lib/chapters"
import { iconOf } from "@/lib/icons"

/** Six bars. One is real. */
export function Logo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0">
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

/** The sections of the open chapter, for a screen with no room for the side menu. */
export function Contents({ open }: { open: Chapter }) {
  if (open.sections.length < 2) return null
  return (
    <nav aria-label="Sections" className="mb-5 lg:hidden">
      <ul className="flex gap-2 max-sm:-mx-4 max-sm:[scrollbar-width:none] max-sm:overflow-x-auto max-sm:overscroll-x-contain max-sm:px-4 sm:flex-wrap">
        {open.sections.map(([id, name]) => {
          const Icon = iconOf(id)
          return (
            <li key={id}>
              <a
                href={`#${id}`}
                className="flex min-h-10 items-center gap-2 rounded-lg border border-border bg-raised px-3 text-base font-medium whitespace-nowrap text-muted-foreground no-underline! transition-colors hover:border-input hover:text-foreground active:scale-[0.98]"
              >
                <Icon aria-hidden="true" className="size-4" />
                {name}
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** At the end of a chapter: where to read on. */
export function NextChapter({ after }: { after: Chapter }) {
  const next = CHAPTERS[CHAPTERS.indexOf(after) + 1]
  if (!next) return null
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
