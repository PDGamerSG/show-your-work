import { SCREENS } from "@/lib/screens"
import { cn } from "@/lib/utils"

/** A picture of one part of the dashboard. Its box keeps its place while the picture loads. */
export function Screen({
  id,
  first = false,
  className,
}: {
  id: string
  /** It is on the first screen, so it is wanted at once. */
  first?: boolean
  className?: string
}) {
  const { alt, size } = SCREENS[id]
  return (
    <img
      src={`${document.documentElement.dataset.root ?? ""}screens/${id}.webp`}
      alt={alt}
      width={size[0]}
      height={size[1]}
      loading={first ? "eager" : "lazy"}
      decoding="async"
      className={cn("bg-panel object-cover object-left-top", className)}
    />
  )
}
