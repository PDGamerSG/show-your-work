import type { Cut, Peeking } from "./types"

/** Who is trading: 0 is our system, 1 is the first planted cheat, and so on. */
export const changedBy = (cut: Cut, trader: number): number =>
  trader === 0 ? cut.decisions_changed : cut.cheats_changed[trader - 1]

/** Starts in the middle, at the next cut that catches every cheat. */
export function firstCut(cuts: Cut[]): number {
  const middle = Math.floor(cuts.length / 2)
  const found = cuts.findIndex(
    (cut, i) => i >= middle && cut.cheats_changed.every((n) => n > 0)
  )
  return found < 0 ? middle : found
}

/** The real price up to the cut, and the made-up one from there on. */
export function drawnPrices(data: Peeking, index: number) {
  return data.cuts.map(({ date }, i) => ({
    day: date,
    real: i <= index ? data.prices[i] : null,
    // Both lines hold the price on the cut itself, so they meet.
    made_up:
      i < index
        ? null
        : i === index
          ? data.prices[i]
          : data.cuts[index].path[i - index - 1],
  }))
}
