import type { Lineup, Num } from "./types"

export const LETTERS = ["A", "B", "C", "D", "E", "F"] as const

/** The six curves in a new order, so the answer cannot be learned by its letter. */
export function shuffled(lineup: Lineup, random = Math.random): Lineup {
  const order = lineup.curves.map((_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return {
    ...lineup,
    curves: order.map((i) => lineup.curves[i]),
    real_index: order.indexOf(lineup.real_index),
  }
}

/** One scale for all six curves. Always includes zero. */
export function sharedRange(curves: Num[][]): [number, number] {
  let low = 0
  let high = 0
  for (const curve of curves) {
    for (const y of curve) {
      if (y === null || !Number.isFinite(y)) continue
      if (y < low) low = y
      if (y > high) high = y
    }
  }
  if (low === high) return [-0.01, 0.01]
  const air = (high - low) * 0.06
  return [low - air, high + air]
}

/** An SVG path. A missing value lifts the pen. */
export function curvePath(
  curve: Num[],
  [low, high]: [number, number],
  width: number,
  height: number
): string {
  const step = curve.length > 1 ? width / (curve.length - 1) : 0
  let down = false
  let path = ""
  curve.forEach((y, i) => {
    if (y === null || !Number.isFinite(y)) {
      down = false
      return
    }
    const top = height - ((y - low) / (high - low)) * height
    path += `${down ? "L" : "M"}${(i * step).toFixed(1)} ${top.toFixed(1)}`
    down = true
  })
  return path
}

export interface Bin {
  from: number
  to: number
  count: number
  /** True when every fake in the bin did at least as well as the real one. */
  beatReal: boolean
}

/**
 * Bins whose edges are lined up on the real result, so no bar mixes fakes that
 * lost to it with fakes that beat it.
 */
export function histogram(fakes: Num[], real: number, target = 36): Bin[] {
  const values = fakes.filter(
    (x): x is number => x !== null && Number.isFinite(x)
  )
  if (values.length === 0) return []
  const low = Math.min(...values)
  const high = Math.max(...values)
  const width = (high - low) / target || Math.abs(real) / 10 || 0.001
  const first = Math.floor((low - real) / width)
  const last = Math.floor((high - real) / width)
  const bins: Bin[] = []
  for (let k = first; k <= last; k++) {
    bins.push({
      from: real + k * width,
      to: real + (k + 1) * width,
      count: 0,
      beatReal: k >= 0,
    })
  }
  for (const x of values) {
    let k = Math.floor((x - real) / width)
    // Division can round a value onto the wrong side of the real result.
    if (x < real && k >= 0) k = -1
    if (x >= real && k < 0) k = 0
    bins[Math.min(Math.max(k - first, 0), bins.length - 1)].count++
  }
  return bins
}

/** A warning when most of a gain came from one year. One event is not a habit. */
export function oneYearNote(year?: number, share?: Num): string | null {
  if (year === undefined || share == null || !Number.isFinite(share))
    return null
  if (share <= 0.5) return null
  return share >= 1
    ? `All of its gain came from ${year}. The other years together lost money.`
    : `${Math.round(share * 100)}% of its gain came from ${year} alone. That is closer to one event than a habit.`
}

export type Verdict = "better" | "unsure" | "worse"

export function verdictKind(verdict: string): Verdict {
  if (verdict === "Better than luck") return "better"
  if (verdict === "No better than luck") return "worse"
  return "unsure"
}

export function verdictReason(verdict: string): string {
  switch (verdictKind(verdict)) {
    case "better":
      return "It beat so many fakes that luck is a poor explanation, even after allowing for five tries."
    case "worse":
      return "It did no better than the middle of its own fakes. Its timing added nothing we can see."
    case "unsure":
      return "It beat more than half of its fakes, but not by enough to rule out luck after five tries."
  }
}

export function guessResult(guess: number, real: number): string {
  return guess === real
    ? `You picked ${LETTERS[guess]}, and ${LETTERS[real]} is the real one.`
    : `You picked ${LETTERS[guess]}. The real one is ${LETTERS[real]}.`
}
