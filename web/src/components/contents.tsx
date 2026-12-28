import { CHAPTERS, type Chapter } from "@/lib/chapters"
import { cn } from "@/lib/utils"

/** The chapters, then the sections of the open one. */
export function Contents({ open }: { open: Chapter }) {
  return (
    <nav aria-label="Contents" className="w-full">
      <ul className="flex flex-wrap gap-x-3 border-b border-foreground/30 max-sm:justify-between max-sm:text-base sm:gap-x-7">
        {CHAPTERS.map((chapter) => (
          <li key={chapter.id}>
            <a
              href={`#${chapter.id}`}
              aria-current={chapter === open ? "true" : undefined}
              className={cn(
                "-mb-px inline-flex min-h-11 items-center border-b-3 font-heading no-underline!",
                chapter === open
                  ? "border-foreground font-bold"
                  : "border-transparent hover:border-foreground/40"
              )}
            >
              {chapter.name}
            </a>
          </li>
        ))}
      </ul>
      {open.sections.length > 1 && (
        <ul className="mt-1.5 flex flex-wrap gap-x-4 text-base">
          {open.sections.map(([id, name]) => (
            <li key={id}>
              <a href={`#${id}`} className="inline-block py-1">
                {name}
              </a>
            </li>
          ))}
        </ul>
      )}
    </nav>
  )
}

/** At the end of a chapter: where to read on. */
export function NextChapter({ after }: { after: Chapter }) {
  const next = CHAPTERS[CHAPTERS.indexOf(after) + 1]
  if (!next) return null
  return (
    <p className="pb-14 lg:pl-[calc(10.5rem+3.5rem)]">
      <a
        href={`#${next.id}`}
        className="inline-block py-2 font-heading text-2xl font-bold"
      >
        Next: {next.question}
      </a>
    </p>
  )
}
