import type { CSSProperties, ReactNode } from "react"

/** A row that is a button where a press does something, and plain text where it does not. */
export function Pressable({
  onPress,
  title,
  className,
  style,
  children,
}: {
  onPress: (() => void) | null
  title: string
  className: string
  style?: CSSProperties
  children: ReactNode
}) {
  if (!onPress)
    return (
      <div className={className} style={style}>
        {children}
      </div>
    )
  return (
    <button
      type="button"
      onClick={onPress}
      title={title}
      style={style}
      className={`${className} transition-colors hover:bg-foreground/10 focus-visible:-outline-offset-2 active:bg-foreground/20`}
    >
      {children}
    </button>
  )
}
