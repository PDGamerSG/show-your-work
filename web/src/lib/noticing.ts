import { percent } from "./format"
import type { Noticing } from "./types"

/** "4 of 5" says more than "80%" for a share of tests. */
export const outOf = (share: number) => {
  if (share >= 0.995) return "almost every time"
  const tens = Math.round(share * 10)
  return tens === 0 ? "almost never" : `about ${tens} times in 10`
}

export const noticingTitle = (final: Noticing) =>
  final.target.noticed >= final.often
    ? "Our test was long enough to find our target, not a small profit"
    : "Our test was too short to find our target"

/** What the final test could and could not have found. */
export function noticingSentences(final: Noticing): [string, string] {
  const small = final.rows.find((row) => row.edge === 0.01)
  return [
    `If the system really made our target of ${percent(final.target.edge, 2)} a year, the final test would have noticed ${outOf(final.target.noticed)}.`,
    `It notices ${outOf(final.often)} from ${percent(final.needed)} a year.${
      small
        ? ` A real profit of ${percent(small.edge, 0)} a year would be noticed only ${outOf(small.noticed)}.`
        : ""
    }`,
  ]
}
