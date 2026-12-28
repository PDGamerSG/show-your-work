import { useSyncExternalStore } from "react"

/** From this width on, the open trade stands beside the table. Under it, it covers the page. */
const WIDE = "(min-width: 80rem)"

function watch(onChange: () => void) {
  const query = window.matchMedia?.(WIDE)
  query?.addEventListener("change", onChange)
  return () => query?.removeEventListener("change", onChange)
}

export const useWide = () =>
  useSyncExternalStore(watch, () => window.matchMedia?.(WIDE).matches ?? true)
