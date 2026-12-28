import { startTransition, useEffect, useState, type ReactNode } from "react"
import { Skeleton } from "@/components/ui/skeleton"

/**
 * Draws a costly part, such as a chart, after the numbers around it are on the screen. Until
 * then a loader holds the place, at the same height, so nothing moves.
 */
export function Later({
  what,
  className,
  children,
}: {
  /** Said by a screen reader, for example "the balance chart". */
  what: string
  /** The height of the finished part, for example "h-56". */
  className: string
  children: ReactNode
}) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let timer = 0
    // A timer inside a frame runs after that frame is on the screen.
    const frame = requestAnimationFrame(() => {
      timer = window.setTimeout(() => startTransition(() => setReady(true)))
    })
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [])
  if (ready) return children
  return (
    <div>
      <span className="sr-only">Drawing {what}</span>
      <Skeleton className={`w-full ${className}`} />
    </div>
  )
}
