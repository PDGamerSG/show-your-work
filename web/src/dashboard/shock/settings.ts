import { useMemo, useState } from "react"
import { nearestFixing } from "@/lib/day"
import type { Period } from "@/lib/types"
import type { ViewProps } from "../views"
import type { RealMove, ShockFile } from "./data"
import { againstUs, findMove, type Day } from "./sums"

/** The largest move a visitor may type, in percent. The sliders stop at 20. */
export const MOST = 50
export const JUMPS = "jumps"

export type Changes = Record<string, string | null>

export interface Settings {
  /** Which day, as a place in the list. */
  day: number
  /** Where the moves start: a real move, every jump at once, or one move of the dollar. */
  base:
    | { kind: "real"; move: RealMove }
    | { kind: "jumps" }
    | { kind: "dollar"; move: number }
  /** Currencies the visitor changed one by one. They replace the start. */
  own: Record<string, number>
  /** Does the same move come again at the second fixing? */
  again: boolean
}

function share(text: string | null): number | null {
  if (text === null || text.trim() === "") return null
  const percent = Number(text)
  if (!Number.isFinite(percent)) return null
  return Math.max(-MOST, Math.min(MOST, percent)) / 100
}

/** What a visitor typed, in percent. It takes a real minus sign and a percent sign too. */
export function typedPercent(text: string): number | null {
  const plain = text
    .replace(/[−–]/g, "-")
    .replace(/[%\s]/g, "")
    .replace(",", ".")
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(plain)) return null
  return Math.max(-MOST, Math.min(MOST, Number(plain)))
}

/** The first screen: the most dollars held, and the largest real day against that. */
export function firstMove(file: ShockFile, period: Period, days: Day[]) {
  const { weight } = days[file.periods[period].picks.dollars]
  const bought = weight.reduce((sum, w) => sum + w, 0) < 0
  return bought ? "usd-down-1" : "usd-up-1"
}

export function readSettings(
  params: URLSearchParams,
  file: ShockFile,
  period: Period,
  days: Day[]
): Settings {
  const { dates, picks } = file.periods[period]
  const asked = params.get("day") ?? ""
  const found = /^\d{4}-\d{2}-\d{2}$/.test(asked)
    ? nearestFixing(dates, asked)
    : null

  const own: Record<string, number> = {}
  for (const currency of file.currencies) {
    const value = share(params.get(currency))
    if (value !== null) own[currency] = value
  }
  const shock = params.get("shock")
  const real = findMove(file.shocks, shock)
  const dollar = share(params.get("usd"))
  let base: Settings["base"] = { kind: "dollar", move: dollar ?? 0 }
  if (shock === JUMPS) base = { kind: "jumps" }
  else if (real) base = { kind: "real", move: real }
  else if (dollar === null && !Object.keys(own).length) {
    const move = findMove(file.shocks, firstMove(file, period, days))
    if (move) base = { kind: "real", move }
  }
  return {
    day: found ? dates.indexOf(found) : picks.dollars,
    base,
    own,
    again: params.get("next") !== "none",
  }
}

/** The move of each currency. Jumps depend on what is held, so they take the positions. */
export function movesFor(settings: Settings, file: ShockFile) {
  const { base, own } = settings
  const fixed = file.currencies.map((_, j) =>
    base.kind === "real"
      ? base.move.moves[j]
      : base.kind === "dollar"
        ? -base.move
        : 0
  )
  const jumps = againstUs(file.gaps)
  return (value: number[]) => {
    const start = base.kind === "jumps" ? jumps(value) : fixed
    return file.currencies.map((c, j) => own[c] ?? start[j])
  }
}

const cleared = (file: ShockFile): Changes => ({
  shock: null,
  usd: null,
  ...Object.fromEntries(file.currencies.map((c) => [c, null])),
})
const text = (percent: number) => String(Number(percent.toFixed(3)))

/** The whole dollar sets all nine currencies. */
export const setDollar = (file: ShockFile, percent: number): Changes => ({
  ...cleared(file),
  usd: text(percent),
})
export const setShock = (file: ShockFile, id: string): Changes => ({
  ...cleared(file),
  shock: id,
})
/** One currency changes and the other eight stay, so the start goes into the address too. */
export function setOne(
  settings: Settings,
  currency: string,
  percent: number
): Changes {
  const { base } = settings
  return {
    shock:
      base.kind === "real"
        ? base.move.id
        : base.kind === "jumps"
          ? JUMPS
          : null,
    usd: base.kind === "dollar" ? text(base.move * 100) : null,
    [currency]: text(percent),
  }
}

/**
 * A drag changes the screen many times a second. The address follows when the drag ends,
 * because browsers refuse too many changes of the address in a short time.
 */
export function useLive({
  params,
  setParams,
}: Pick<ViewProps, "params" | "setParams">) {
  const [draft, setDraft] = useState<Changes | null>(null)
  const written = params.toString()
  const live = useMemo(() => {
    const now = new URLSearchParams(written)
    for (const [key, value] of Object.entries(draft ?? {}))
      if (value === null) now.delete(key)
      else now.set(key, value)
    return now
  }, [written, draft])
  return {
    live,
    drag: setDraft as (changes: Changes) => void,
    commit(changes: Changes) {
      setDraft(null)
      setParams(changes)
    },
  }
}
