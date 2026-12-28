import { startTransition, useEffect, useState, type ReactNode } from "react"

/** What is below the first screen. It is drawn right after that screen, so the screen does not wait for it. */
export function Soon({ children }: { children: ReactNode }) {
  const [now, setNow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => startTransition(() => setNow(true)), 30)
    return () => clearTimeout(timer)
  }, [])
  return now ? children : null
}
