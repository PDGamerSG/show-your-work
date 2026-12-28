import { useSyncExternalStore } from "react"

/** The same width as `roomy` in index.css. From it on, the open trade stands beside the table. Under it, it opens over the page. */
const WIDE = "(min-width: 94.5rem)"

function watch(onChange: () => void) {
  const query = window.matchMedia?.(WIDE)
  query?.addEventListener("change", onChange)
  return () => query?.removeEventListener("change", onChange)
}

export const useWide = () =>
  useSyncExternalStore(watch, () => window.matchMedia?.(WIDE).matches ?? true)
