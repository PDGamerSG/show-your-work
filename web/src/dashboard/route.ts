import { useSyncExternalStore } from "react"
import type { Period } from "@/lib/types"
import { VIEWS, type View } from "./views"

const PERIODS: Period[] = ["development", "final"]

/** "#/trades?period=final&currency=EUR" */
export function readRoute(hash: string): {
  view: View
  period: Period
  params: URLSearchParams
} {
  const [path, query = ""] = hash.replace(/^#\/?/, "").split("?")
  const params = new URLSearchParams(query)
  const asked = params.get("period") as Period
  params.delete("period")
  return {
    view: VIEWS.find((v) => v.id === path.split("/")[0]) ?? VIEWS[0],
    period: PERIODS.includes(asked) ? asked : "final",
    params,
  }
}

export function hrefOf(
  view: string,
  period: Period,
  params: URLSearchParams | Record<string, string> = {}
): string {
  const all = new URLSearchParams(params)
  all.set("period", period)
  return `#/${view}?${all}`
}

/** These name a day, a trade or a year, so they mean nothing in the other years. */
const OF_ONE_PERIOD = ["day", "trade", "page", "year"]

/** The same screen with the same settings, in the other years. */
export function inYears(
  view: string,
  period: Period,
  params: URLSearchParams
): string {
  const kept = [...params].filter(([key]) => !OF_ONE_PERIOD.includes(key))
  return hrefOf(view, period, new URLSearchParams(kept))
}

/** A section of a part of the test, for example sectionHref("risk"). */
export const sectionHref = (section: string) => `#${section}`

const listeners = new Set<() => void>()
const tell = () => listeners.forEach((listener) => listener())
function follow(listener: () => void) {
  listeners.add(listener)
  window.addEventListener("hashchange", listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("hashchange", listener)
  }
}

export function useRoute() {
  const hash = useSyncExternalStore(follow, () => window.location.hash)
  const route = readRoute(hash)

  function setParams(changes: Record<string, string | null>) {
    // Read the address again: two changes may come before the next drawing.
    const now = readRoute(window.location.hash)
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) now.params.delete(key)
      else now.params.set(key, value)
    }
    const next = hrefOf(now.view.id, now.period, now.params)
    window.history.replaceState(null, "", next)
    tell()
  }
  return { ...route, setParams }
}
