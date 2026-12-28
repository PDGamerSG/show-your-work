import { useCallback, useEffect, useState } from "react"
import { settled } from "./data"

export type Loaded<T> =
  | { status: "loading" }
  | { status: "error"; error: Error; retry: () => void }
  | { status: "ready"; data: T }

/** `key` names what is being read. A new key means a new read. The same key always means the same data. */
export function useData<T>(key: string, read: () => Promise<T>): Loaded<T> {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ id: string; error?: Error }>({
    id: "",
  })
  const id = `${key}#${attempt}`
  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  useEffect(() => {
    if (settled.has(key)) return
    let current = true
    read().then(
      (data) => {
        settled.set(key, data)
        if (current) setResult({ id })
      },
      (error: unknown) =>
        current &&
        setResult({
          id,
          error: error instanceof Error ? error : new Error(String(error)),
        })
    )
    return () => {
      current = false
    }
    // `id` stands for everything `read` depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  if (settled.has(key)) return { status: "ready", data: settled.get(key) as T }
  if (result.id === id && result.error)
    return { status: "error", error: result.error, retry }
  return { status: "loading" }
}
