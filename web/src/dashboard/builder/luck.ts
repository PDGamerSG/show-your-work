import { YEAR } from "./factors"

/**
 * How good the best of many systems with no skill looks.
 *
 * The idea is from Bailey and Lopez de Prado, "The Deflated Sharpe Ratio" (2014). A system with no
 * skill has a true score of 0. Over a limited number of years its measured score still lands
 * around 0 with a spread of about 1 / sqrt(years). The best of N such scores is expected to be
 * that spread times the expected highest of N normal draws.
 *
 * The paper takes the spread from the tries themselves. We do not: a visitor's tries are often
 * close copies of each other, and then their spread is far too small. The spread used here assumes
 * that all tries are independent and that nobody pays costs. Copies and costs both make lucky
 * scores lower than the mark. Without them the mark is close, not exact: real returns have
 * larger jumps than a normal curve. The best of 100 systems without skill averaged from 0.69 to
 * 0.77 in our engine, and the mark is 0.72.
 */
export const spreadOf = (days: number) => Math.sqrt(YEAR / days)

const STEP = 0.01
const EDGE = 8
/** The normal curve added up from the left: the chance of a draw below each point. */
const BELOW = (() => {
  const curve = (x: number) => Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI)
  const sums = [0]
  for (let k = 1; k <= (2 * EDGE) / STEP; k++) {
    const x = -EDGE + k * STEP
    sums.push(sums[k - 1] + (STEP * (curve(x - STEP) + curve(x))) / 2)
  }
  return sums
})()

/** The expected highest of `tries` independent draws from a normal curve with spread 1. */
export function expectedHighest(tries: number): number {
  let sum = 0
  for (let k = 1; k < BELOW.length; k++) {
    // The chance that the highest draw lands in this small step, times where the step is.
    const chance = BELOW[k] ** tries - BELOW[k - 1] ** tries
    sum += chance * (-EDGE + (k - 0.5) * STEP)
  }
  return sum
}

export interface Luck {
  tries: number
  /** The score that the best of so many lucky systems is expected to reach. One try has no best. */
  mark: number | null
  /** How often luck alone still gets past the mark without costs, from 0 to 1. */
  past: number
}

export function luckOf(tries: number, days: number): Luck {
  const highest = expectedHighest(Math.max(1, tries))
  const below = BELOW[Math.round((highest + EDGE) / STEP)]
  return {
    tries,
    mark: tries < 2 ? null : highest * spreadOf(days),
    past: 1 - below ** Math.max(1, tries),
  }
}
