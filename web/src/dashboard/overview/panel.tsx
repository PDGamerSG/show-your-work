import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** One cell of the desk. Its edges are the gaps of the grid around it. */
export function Panel({
  id,
  title,
  aside,
  level: Heading = "h2",
  className,
  children,
}: {
  id: string
  title: string
  aside?: ReactNode
  level?: "h2" | "h3"
  className?: string
  children: ReactNode
}) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn(
        "panel min-w-0 rounded-none border-0 px-4 py-4 sm:px-5",
        className
      )}
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
        <Heading id={`${id}-title`} className="text-base leading-6">
          {title}
        </Heading>
        {aside && (
          <div className="text-sm leading-6 text-muted-foreground pointer-coarse:[&_a]:inline-flex pointer-coarse:[&_a]:min-h-10 pointer-coarse:[&_a]:items-center">
            {aside}
          </div>
        )}
      </div>
      {children}
    </section>
  )
}
