import { useEffect, useRef, useState } from "react"
import type { Mix } from "./data"
import { setPart, shownParts, writeParts, type Choice } from "./engine"

const WAIT = 200 // milliseconds without a change before the address changes

/**
 * The parts on screen while someone changes them. The address follows after a short rest, because
 * browsers limit how often it may change.
 *
 * All changes to one system in a row start from the same parts. So a part that goes to 100% and
 * back gives the other systems back what they had.
 */
export function useParts(
  mix: Mix,
  fromAddress: Choice,
  setParams: (changes: Record<string, string | null>) => void
) {
  const [draft, setDraft] = useState<number[] | null>(null)
  const base = useRef<{ at: number; parts: number[]; gave: string } | null>(
    null
  )
  const waiting = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(waiting.current), [])

  const choice: Choice = draft
    ? { ...fromAddress, way: null, own: draft, yearly: false }
    : fromAddress

  function change(at: number, percent: number) {
    const now = shownParts(choice)
    const same =
      base.current?.at === at && base.current.gave === now.join() && choice.own
    const parts = same ? base.current!.parts : now
    const next = setPart(parts, at, percent)
    base.current = { at, parts, gave: next.join() }
    setDraft(next)
    clearTimeout(waiting.current)
    waiting.current = setTimeout(() => {
      setParams({
        parts: writeParts(mix, next),
        way: null,
        fit: null,
        year: null,
      })
      setDraft(null)
    }, WAIT)
  }

  /** Any other setting. It drops a change that is still waiting. */
  function set(changes: Record<string, string | null>) {
    clearTimeout(waiting.current)
    if (draft && !("way" in changes))
      changes = { parts: writeParts(mix, draft), way: null, ...changes }
    setDraft(null)
    setParams(changes)
  }

  return { choice, change, set }
}
