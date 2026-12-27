import type { Bridge, Storm } from "./types"

/** One bar, in dollars. A step starts where the last one ended. */
export interface Step {
  id: keyof Bridge
  name: string
  note: string
  from: number
  to: number
}

const LINES: [id: keyof Bridge, name: string, note: string][] = [
  ["price", "Price moves", "What we held rose or fell"],
  ["interest", "Interest", "Earned or paid while holding, before financing"],
  ["costs", "Trading costs", "Paid on every buy and sell"],
  ["markup", "Financing markup", "Charged each day a position stays open"],
]

/** Walks from $0 to the net result. The last bar goes back to $0 and shows the total. */
export function bridgeSteps(bridge: Bridge): Step[] {
  let balance = 0
  const steps = LINES.map(([id, name, note]) => {
    const from = balance
    balance += bridge[id]
    return { id, name, note, from, to: balance }
  })
  return [
    ...steps,
    { id: "net", name: "Net result", note: "", from: 0, to: bridge.net },
  ]
}

/** The lowest and highest point of all bars. Always includes zero and is never empty. */
export function barRange(bars: { from: number; to: number }[]): {
  low: number
  high: number
} {
  const ends = bars.flatMap((bar) => [bar.from, bar.to])
  const low = Math.min(0, ...ends)
  const high = Math.max(0, ...ends)
  return low === high ? { low: 0, high: 1 } : { low, high }
}

/** The biggest storms in date order, and the rest added together, so nothing goes missing. */
export function biggestStorms(
  storms: Storm[],
  most = 5
): { shown: Storm[]; others: number; othersGain: number } {
  const bySize = [...storms].sort((a, b) => Math.abs(b.gain) - Math.abs(a.gain))
  const rest = bySize.slice(most)
  return {
    shown: bySize.slice(0, most).sort((a, b) => a.from.localeCompare(b.from)),
    others: rest.length,
    othersGain: rest.reduce((sum, storm) => sum + storm.gain, 0),
  }
}
