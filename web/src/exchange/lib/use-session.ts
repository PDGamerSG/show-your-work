import { createContext, useContext, useSyncExternalStore } from "react"
import { currentVersion, subscribe, type Session } from "./session"

export const SessionContext = createContext<Session | null>(null)

/** Draws again whenever the books, the prices or the account change. */
export const useChanges = () => useSyncExternalStore(subscribe, currentVersion)

export function useSession(): Session {
  useChanges()
  const session = useContext(SessionContext)
  if (!session) throw new Error("useSession needs an open market")
  return session
}
