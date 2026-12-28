import { useSyncExternalStore, type ReactNode } from "react"

const PHONE = "(max-width: 39.99rem)" // below Tailwind's `sm`

function watch(onChange: () => void) {
  const query = window.matchMedia?.(PHONE)
  query?.addEventListener("change", onChange)
  return () => query?.removeEventListener("change", onChange)
}

const isPhone = () => window.matchMedia?.(PHONE).matches ?? false

/** Long supporting detail. On a phone it waits behind its title. On a wider screen it is in view. */
export function Fold({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  const phone = useSyncExternalStore(watch, isPhone)
  if (!phone) return children
  return (
    <details className="mt-3 border-y border-foreground/30">
      <summary className="cursor-pointer py-2 font-bold">{title}</summary>
      <div className="pb-4">{children}</div>
    </details>
  )
}
