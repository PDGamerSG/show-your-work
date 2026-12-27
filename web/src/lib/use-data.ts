import { useCallback, useEffect, useState } from "react"

export type Loaded<T> =
  | { status: "loading" }
  | { status: "error"; error: Error; retry: () => void }
  | { status: "ready"; data: T }

/** `key` names what is being read. A new key means a new read. */
export function useData<T>(key: string, read: () => Promise<T>): Loaded<T> {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ id: string; data?: T; error?: Error }>(
    { id: "" }
  )
  const id = `${key}#${attempt}`
  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  useEffect(() => {
    let current = true
    read().then(
      (data) => current && setResult({ id, data }),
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

  if (result.id !== id) return { status: "loading" }
  if (result.error) return { status: "error", error: result.error, retry }
  return { status: "ready", data: result.data as T }
}
