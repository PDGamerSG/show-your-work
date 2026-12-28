import { useEffect, useState } from "react"

/** The value once it has stood still for a moment. Values on the way there are never seen. */
export function useSettled<T>(value: T, wait: number): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    if (settled === value) return
    const timer = setTimeout(() => setSettled(value), wait)
    return () => clearTimeout(timer)
  }, [value, settled, wait])
  return settled
}
