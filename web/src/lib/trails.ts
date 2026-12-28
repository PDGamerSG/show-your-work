import type { Lineup, Num } from "./types"

export interface Trail {
  /** Extra profit along the way, evenly spaced from the first day to the last. */
  values: number[]
  real: boolean
}

export const POINTS = 220
/** A line keeps this many of its own turns. More looks like static, fewer hides the falls. */
const TURNS = 26

/** Averages the days around each turn. Near an end there are fewer, so both ends stay true. */
function turnsOf(curve: Num[]): number[] {
  let last = 0
  const full = curve.map((v) => (last = v ?? last))
  const reach = Math.round((full.length / TURNS) * 0.9)
  return Array.from({ length: TURNS + 1 }, (_, i) => {
    if (i === 0) return 0
    const at = Math.round((i / TURNS) * (full.length - 1))
    const room = Math.min(reach, at, full.length - 1 - at)
    const near = full.slice(at - room, at + room + 1)
    return near.reduce((a, b) => a + b, 0) / near.length
  })
}

/** A smooth line through every turn (Catmull-Rom). */
function flow(turns: number[], points: number): number[] {
  const end = turns.length - 1
  const turn = (i: number) => turns[Math.min(end, Math.max(0, i))]
  return Array.from({ length: points }, (_, i) => {
    const place = (i / (points - 1)) * end
    const k = Math.min(end - 1, Math.floor(place))
    const t = place - k
    const [a, b, c, d] = [turn(k - 1), turn(k), turn(k + 1), turn(k + 2)]
    return (
      b +
      0.5 *
        t *
        (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
    )
  })
}

/** Every curve of every lineup. The real ones come last, so they are drawn on top. */
export function trailsOf(lineups: Lineup[], points = POINTS): Trail[] {
  return lineups
    .flatMap((l) =>
      l.curves.map((curve, i) => ({
        values: flow(turnsOf(curve), points),
        real: i === l.real_index,
      }))
    )
    .sort((a, b) => Number(a.real) - Number(b.real))
}
