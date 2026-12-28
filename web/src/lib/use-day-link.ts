import { useEffect, useState } from "react"
import { CURRENCY_NAMES } from "./day"
import type { Index, Period } from "./types"

export interface Selection {
  date: string
  currency: string
}

interface Page {
  period: Period
  choice?: Selection
}

export function dayHash(period: Period, choice: Selection) {
  return `#day=${choice.date}-${choice.currency}&period=${period}`
}

export function readDay(hash: string, index: Index): Page | undefined {
  const params = new URLSearchParams(hash.slice(1))
  const match = params.get("day")?.match(/^(\d{4}-\d{2}-\d{2})-([A-Z]{3})$/)
  const period = index.periods.find((p) => p === params.get("period"))
  if (!period || !match || !CURRENCY_NAMES[match[2]]) return
  return { period, choice: { date: match[1], currency: match[2] } }
}

/** A tool of the dashboard has the years in its address too: "#/trades?period=final". */
function readTool(hash: string, index: Index): Page | undefined {
  if (!hash.startsWith("#/")) return
  const asked = new URLSearchParams(hash.split("?")[1]).get("period")
  const period = index.periods.find((p) => p === asked)
  return period && { period }
}

const readPage = (index: Index) =>
  readTool(location.hash, index) ?? readDay(location.hash, index)

/** A plain section link scrolls as usual. Keep the selection with its history entry for Back. */
export function useDayLink(index: Index) {
  const [page, setPage] = useState<Page>(
    () =>
      readPage(index) ?? {
        period: index.periods.includes(index.default)
          ? index.default
          : index.periods[0],
      }
  )

  useEffect(() => {
    function restore() {
      const linked = readPage(index)
      const saved = history.state?.book
      if (linked || saved) setPage(linked ?? saved)
    }
    window.addEventListener("popstate", restore)
    window.addEventListener("hashchange", restore)
    return () => {
      window.removeEventListener("popstate", restore)
      window.removeEventListener("hashchange", restore)
    }
  }, [index])

  function visit(next: Page, hash: string) {
    if (hash !== location.hash || next.period !== page.period) {
      history.replaceState({ ...history.state, book: page }, "")
      const needsDay =
        next.period !== page.period && !!readDay(location.hash, index)
      history.pushState({ book: next, needsDay }, "", hash || location.href)
    }
    setPage(next)
  }

  function choose(choice: Selection) {
    visit({ period: page.period, choice }, dayHash(page.period, choice))
  }

  function setPeriod(period: Period) {
    if (page.period !== period)
      visit({ period }, readDay(location.hash, index) ? "#day" : location.hash)
  }

  return { ...page, choose, setPeriod }
}
