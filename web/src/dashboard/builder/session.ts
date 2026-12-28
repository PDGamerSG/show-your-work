import { useSyncExternalStore } from "react"
import type { Facts } from "./facts"

/** One system that was run on the practice years. */
export interface Try {
  /** Its settings, as they stand in an address. Our own system is "". */
  key: string
  score: number
  totalReturn: number
  largestFall: number
  trades: number
  /** Run after the final years were opened. */
  after: boolean
}

export interface Session {
  tries: Try[]
  /** The one system whose final years were opened. */
  locked: string | null
}

export const STORE = "trademaster.builder"
const EMPTY: Session = { tries: [], locked: null }

function isTry(value: unknown): value is Try {
  if (typeof value !== "object" || value === null) return false
  const t = value as Try
  return (
    typeof t.key === "string" &&
    typeof t.after === "boolean" &&
    [t.score, t.totalReturn, t.largestFall, t.trades].every(Number.isFinite)
  )
}

function read(): Session {
  try {
    const kept = JSON.parse(
      sessionStorage.getItem(STORE) ?? "null"
    ) as Session | null
    if (!Array.isArray(kept?.tries)) return EMPTY
    return {
      tries: kept.tries.filter(isTry),
      locked: typeof kept.locked === "string" ? kept.locked : null,
    }
  } catch {
    return EMPTY // the browser keeps nothing, or something else wrote here
  }
}

let session: Session | null = null
const listeners = new Set<() => void>()
const now = () => (session ??= read())

function save(next: Session) {
  session = next
  try {
    sessionStorage.setItem(STORE, JSON.stringify(next))
  } catch {
    // Without storage the count still holds until the page is closed.
  }
  listeners.forEach((tell) => tell())
}

/** Count a system once. One that never trades has shown nothing, so it is not a try. */
export function countTry(key: string, facts: Facts) {
  const { tries, locked } = now()
  if (facts.trades === 0 || tries.some((t) => t.key === key)) return
  const { score, totalReturn, largestFall, trades } = facts
  const after = locked !== null
  save({
    locked,
    tries: [...tries, { key, score, totalReturn, largestFall, trades, after }],
  })
}

/** Open the final years for one system. There is no way back and no second one. */
export function lock(key: string) {
  if (now().locked === null) save({ ...now(), locked: key })
}

/** Only for tests: read the browser's storage again. */
export function forgetSession() {
  session = null
}

export function useSession(): Session {
  return useSyncExternalStore((tell) => {
    listeners.add(tell)
    return () => listeners.delete(tell)
  }, now)
}

export const bestOf = (tries: Try[]): Try | null =>
  tries.reduce<Try | null>(
    (best, t) => (best && best.score >= t.score ? best : t),
    null
  )
