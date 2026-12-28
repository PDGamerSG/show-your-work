import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** One entry in the exercise book. Notes go in the ruled margin; on a phone they sit under the title. */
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
  /** The opening section: less air above it, and no notes on a phone, so the exercise shows sooner. */
  first?: boolean
  children: ReactNode
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(
        "grid scroll-mt-16 gap-x-14 py-14 lg:grid-cols-[10.5rem_minmax(0,1fr)] lg:py-21",
        first && "pt-7 lg:pt-14"
      )}
    >
      <div className="lg:col-start-2">
        {beforeTitle}
        <h2
          id={`${id}-title`}
          tabIndex={-1}
          className={cn(
            "max-w-3xl text-[1.75rem] leading-[1.15] sm:text-4xl",
            beforeTitle && "scroll-mt-16"
          )}
        >
          {title}
        </h2>
        {intro && <div className="mt-4 max-w-[42rem]">{intro}</div>}
      </div>
      {notes.length > 0 && (
        <dl
          className={cn(
            "mt-5 flex flex-wrap gap-x-6 gap-y-1 text-base leading-snug text-muted-foreground lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mt-1.5 lg:flex-col lg:gap-y-4 lg:text-right",
            first && "max-lg:hidden"
          )}
        >
          {notes.map(([label, value]) => (
            <div key={label} className="flex gap-1.5 lg:block">
              <dt>{label}</dt>
              <dd className="font-mono text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div
        className={cn("mt-7 min-w-0 lg:col-start-2", first && "mt-4 sm:mt-7")}
      >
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
    <div className={cn("mt-14", className)}>
      <h3 className="text-2xl leading-tight">{title}</h3>
      <div className="mt-3">{children}</div>
    </div>
  )
}
