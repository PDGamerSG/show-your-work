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
      className={cn("loader text-sm text-muted-foreground", className)}
    >
      {/* A tall box may end below the window, so the bars stay in its upper part. */}
      <div className="flex h-full max-h-[60svh] flex-col items-center justify-center gap-3">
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
    </div>
  )
}
