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
  /** False if the browser stores nothing, so all of this is lost when the page loads again. */
  kept: boolean
}

export const STORE = "trademaster.builder"

function store(session: Session): boolean {
  try {
    const { tries, locked } = session
    sessionStorage.setItem(STORE, JSON.stringify({ tries, locked }))
    return true
  } catch {
    return false
  }
}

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
  let found: Partial<Session> | null = null
  try {
    found = JSON.parse(sessionStorage.getItem(STORE) ?? "null")
  } catch {
    // Something else wrote here, or there is no storage. Writing below tells which.
  }
  const session = {
    tries: Array.isArray(found?.tries) ? found.tries.filter(isTry) : [],
    locked: typeof found?.locked === "string" ? found.locked : null,
    kept: true,
  }
  return { ...session, kept: store(session) }
}

let session: Session | null = null
const listeners = new Set<() => void>()
const now = () => (session ??= read())

function save(changes: Partial<Session>) {
  const next = { ...now(), ...changes }
  session = { ...next, kept: store(next) }
  listeners.forEach((tell) => tell())
}

/** Two settings can lead to the very same trades. Then they are one system. */
const sameResult = (a: Try, b: Try) =>
  a.score === b.score &&
  a.totalReturn === b.totalReturn &&
  a.largestFall === b.largestFall &&
  a.trades === b.trades

/** Count a system once. One that never trades has shown nothing, so it is not a try. */
export function countTry(key: string, facts: Facts) {
  const { tries, locked } = now()
  const { score, totalReturn, largestFall, trades } = facts
  const after = locked !== null
  const next = { key, score, totalReturn, largestFall, trades, after }
  if (trades === 0) return
  if (tries.some((t) => t.key === key || sameResult(t, next))) return
  save({ tries: [...tries, next] })
}

/** Open the final years for one system. There is no way back and no second one. */
export function lock(key: string) {
  if (now().locked === null) save({ locked: key })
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
