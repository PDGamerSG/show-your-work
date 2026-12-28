import { ArrowRightIcon } from "lucide-react"
import { CHAPTERS, type Chapter } from "@/lib/chapters"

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

/** The sections of the open chapter, for a screen with no room for the side menu. */
export function Contents({ open }: { open: Chapter }) {
  return (
    <nav aria-label="Sections" className="mt-5 xl:hidden">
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
