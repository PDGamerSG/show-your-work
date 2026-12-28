/** Real daily prices, 2005 to 2026. The file is written by `afterwards past_prices`. */
export interface PastPrices {
  dates: string[]
  /** The last day of each test period. It has no order for a next day. */
  no_decision: string[]
  prices: Record<string, number[]>
}

let asked: Promise<PastPrices> | undefined

export function loadPast(): Promise<PastPrices> {
  asked ??= fetch("../data/past_prices.json")
    .then(async (response) => {
      if (!response.ok) throw new Error(`Status ${response.status}`)
      const past = (await response.json()) as PastPrices
      const full = Object.values(past.prices ?? {})
      if (!full.length || full.some((p) => p.length !== past.dates.length))
        throw new Error("The file is not complete")
      return past
    })
    .catch((error) => {
      asked = undefined // so that "Try again" asks again
      throw error
    })
  return asked
}

/** The last fixing on or before a day. Weekends and holidays have none of their own. */
export function rowOf(dates: string[], day: string): number {
  let low = 0
  let high = dates.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (dates[middle] <= day) low = middle + 1
    else high = middle
  }
  return Math.max(0, low - 1)
}

/** The same day a year earlier, or null before the file begins. */
export function yearBefore(dates: string[], row: number): number | null {
  const day = `${Number(dates[row].slice(0, 4)) - 1}${dates[row].slice(4)}`
  return day < dates[0] ? null : rowOf(dates, day)
}

/** The page with our system's decision for this currency on this day, or null if it made none. */
export function decisionLink(
  past: PastPrices,
  row: number,
  currency: string
): string | null {
  const day = past.dates[row]
  if (past.no_decision.includes(day)) return null
  const period = day <= past.no_decision[0] ? "development" : "final"
  return `../dashboard/#day=${day}-${currency}&period=${period}`
}

/** Five figures that count, so a yen and a pound are equally exact. */
export const digitsOf = (price: number) =>
  Math.max(2, 4 - Math.floor(Math.log10(price)))
