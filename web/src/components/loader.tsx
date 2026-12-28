import type { CSSProperties } from "react"
import { cn } from "@/lib/utils"

/** The five bars of the logo, moving. It waits a moment, so that a quick answer shows no loader. */
export function Loader({
  what,
  className,
  style,
}: {
  what: string
  className?: string
  style?: CSSProperties
}) {
  return (
    <div
      role="status"
      style={style}
      data-loader
      className={cn(
        "loader flex flex-col items-center justify-center gap-3 text-sm text-muted-foreground",
        className
      )}
    >
      <span aria-hidden="true" className="flex h-7 items-center gap-1">
        {[12, 20, 8, 28, 16].map((height, i) => (
          <span
            key={i}
            className="loader-bar w-1 rounded-full bg-foreground"
            style={{ height, animationDelay: `${i * 110}ms` }}
          />
        ))}
      </span>
      <span>Loading {what}</span>
    </div>
  )
}
