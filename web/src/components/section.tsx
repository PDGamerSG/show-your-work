import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** One panel. Its facts sit beside the title, as they do above a price chart. */
export function Section({
  id,
  title,
  beforeTitle,
  intro,
  notes = [],
  first = false,
  children,
}: {
  id: string
  title: string
  beforeTitle?: ReactNode
  intro?: ReactNode
  notes?: [label: string, value: ReactNode][]
  /** The opening section: no notes on a phone, so the exercise shows sooner. */
  first?: boolean
  children: ReactNode
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="panel mt-4 scroll-mt-18 px-4 py-8 sm:px-8 sm:py-10 lg:mt-5 lg:px-12 lg:py-12"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-12 gap-y-5">
        <div className="max-w-[44rem]">
          {beforeTitle}
          <h2
            id={`${id}-title`}
            tabIndex={-1}
            className="text-2xl leading-[1.18] outline-none sm:text-[2rem]"
          >
            {title}
          </h2>
          {intro && (
            <div className="mt-3 max-w-[42rem] text-muted-foreground [&_button]:text-foreground [&_strong]:text-foreground">
              {intro}
            </div>
          )}
        </div>
        {notes.length > 0 && (
          <dl
            className={cn(
              "flex flex-wrap gap-x-7 gap-y-2 pt-1 text-sm leading-5",
              first && "max-lg:hidden"
            )}
          >
            {notes.map(([label, value]) => (
              <div key={label}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <div className={cn("mt-7 min-w-0", first && "mt-5 sm:mt-7")}>
        {children}
      </div>
    </section>
  )
}

export function Part({
  title,
  children,
  className,
}: {
  title: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn("mt-10 border-t border-border pt-8", className)}>
      <h3 className="text-xl leading-tight">{title}</h3>
      <div className="mt-3">{children}</div>
    </div>
  )
}
