import type { FixedRules } from "./pack"

/** A copy of src/showwork/risk.py: rules for one position and for the whole account. */

export type Gate =
  | "OK"
  | "RETIRED"
  | "DRAWDOWN_PAUSE"
  | "MONTHLY_LOSS"
  | "DAILY_LOSS"
  | "COOLING_OFF"
  | "NO_ROOM"
  | "CUT_TO_FIT"

type Limits = FixedRules["limits"]

/** Shares of the balance, not percent. */
export interface Sizing {
  plannedLoss: number
  stressLoss: number
  cap: number
  stopSigmas: number
}

/** The smallest of three sizes: by the stop, by a sudden jump, and the largest allowed. */
export function wantedSize(vol: number, jump: number, sizing: Sizing): number {
  const distance = vol * sizing.stopSigmas
  const planned = distance ? sizing.plannedLoss / distance : Infinity
  const stress = sizing.stressLoss / jump
  if (planned <= stress && planned <= sizing.cap) return planned
  return stress <= sizing.cap ? stress : sizing.cap
}

export function stopHit(
  side: number,
  entry: number,
  price: number,
  distance: number
): boolean {
  return side === 1
    ? price < entry && price <= entry * (1 - distance)
    : price > entry && price >= entry * (1 + distance)
}

const isClose = (a: number, b: number) =>
  a === b || Math.abs(a - b) <= 1e-12 * Math.max(Math.abs(a), Math.abs(b))

/** How much of a new position fits under the two exposure limits. */
export function room(
  wanted: number,
  side: number,
  gross: number,
  net: number,
  limits: { gross: number; net: number; minRoom: number }
): [weight: number, gate: Gate] {
  const available = Math.min(limits.gross - gross, limits.net - side * net)
  if (side * net + Math.min(wanted, available) < -limits.net)
    return [0, "NO_ROOM"]
  const minimum = wanted * limits.minRoom
  if (available < minimum && !isClose(available, minimum)) return [0, "NO_ROOM"]
  return available < wanted ? [available, "CUT_TO_FIT"] : [wanted, "OK"]
}

/** What the account does after a loss: half size, a pause, and a stop for good. */
export class Ladder {
  factor = 1
  retired = false
  private high: number
  private peak: number
  private restart: number | null = null
  private recoveryEnd: number | null = null
  private recoveryBase = 0

  constructor(start: number) {
    this.high = start
    this.peak = start
  }

  step(t: number, equity: number, limits: Limits): Gate {
    this.high = Math.max(this.high, equity)
    if (this.retired || equity <= this.high * (1 - limits.retire_drawdown)) {
      this.retired = true
      this.factor = 0
      return "RETIRED"
    }

    if (this.restart !== null) {
      if (t < this.restart) return "DRAWDOWN_PAUSE"
      this.restart = null
      this.peak = equity
      this.recoveryBase = equity
      this.recoveryEnd = t + limits.recover_days
    }

    this.peak = Math.max(this.peak, equity)
    if (equity <= this.peak * (1 - limits.flat_drawdown)) {
      this.factor = 0
      this.restart = t + limits.flat_days
      return "DRAWDOWN_PAUSE"
    }

    if (
      this.recoveryEnd !== null &&
      (t >= this.recoveryEnd ||
        equity >= this.recoveryBase * (1 + limits.recover_gain))
    )
      this.recoveryEnd = null
    const belowCut = equity <= this.peak * (1 - limits.halve_drawdown)
    this.factor = belowCut || this.recoveryEnd !== null ? 0.5 : 1
    return "OK"
  }
}
