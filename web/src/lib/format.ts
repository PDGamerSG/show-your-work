import type { Num } from "./types"

const NONE = "not available"
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]
const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]

const usable = (x: Num | undefined): x is number =>
  typeof x === "number" && Number.isFinite(x)

/** Rounds first, so a tiny loss never prints as "−0.0%". */
function fixed(x: number, digits: number): { text: string; sign: -1 | 0 | 1 } {
  const rounded = Number(x.toFixed(digits))
  const text = Math.abs(rounded).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
  return { text, sign: rounded > 0 ? 1 : rounded < 0 ? -1 : 0 }
}

/** 0.034 -> "3.4%" */
export function percent(x: Num | undefined, digits = 1): string {
  if (!usable(x)) return NONE
  const { text, sign } = fixed(x * 100, digits)
  return `${sign < 0 ? "−" : ""}${text}%`
}

/** 0.034 -> "+3.4%" */
export function signedPercent(x: Num | undefined, digits = 1): string {
  if (!usable(x)) return NONE
  const { text, sign } = fixed(x * 100, digits)
  return `${sign < 0 ? "−" : sign > 0 ? "+" : ""}${text}%`
}

/** 1034000 -> "$1,034,000" */
export function money(x: Num | undefined): string {
  if (!usable(x)) return NONE
  const { text, sign } = fixed(x, 0)
  return `${sign < 0 ? "−" : ""}$${text}`
}

/** 36418 -> "+$36,418" */
export function signedMoney(x: Num | undefined): string {
  if (!usable(x)) return NONE
  const { text, sign } = fixed(x, 0)
  return `${sign < 0 ? "−" : sign > 0 ? "+" : ""}$${text}`
}

/** -22.85 -> "−$22.85". For a bill, where every cent counts. */
export function cents(x: Num | undefined): string {
  if (!usable(x)) return NONE
  const { text, sign } = fixed(x, 2)
  return `${sign < 0 ? "−" : ""}$${text}`
}

export function count(x: Num | undefined): string {
  return usable(x) ? fixed(x, 0).text : NONE
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${count(n)} ${n === 1 ? one : many}`
}

function parts(iso: string): Date | null {
  const day = new Date(`${iso}T00:00:00Z`)
  return Number.isNaN(day.getTime()) ? null : day
}

/** "2008-10-08" -> "8 Oct 2008" */
export function date(iso: string | null | undefined): string {
  const day = iso ? parts(iso) : null
  return day
    ? `${day.getUTCDate()} ${MONTHS[day.getUTCMonth()]} ${day.getUTCFullYear()}`
    : NONE
}

/** "2008-10-08" -> "Wednesday 8 Oct 2008" */
export function longDate(iso: string): string {
  const day = parts(iso)
  return day ? `${DAYS[day.getUTCDay()]} ${date(iso)}` : NONE
}

/** "2005-01" -> "Jan 2005" */
export function month(ym: string): string {
  const [year, m] = ym.split("-")
  return `${MONTHS[Number(m) - 1] ?? "?"} ${year}`
}

export const monthLetters = MONTHS.map((m) => m[0])
export const monthNames = MONTHS

/** Whole years, rounded, for "in 12 years". */
export function years(start: string, end: string): string {
  const a = parts(start)
  const b = parts(end)
  if (!a || !b) return NONE
  const span = (b.getTime() - a.getTime()) / (365.25 * 86_400_000)
  if (span < 1) return plural(Math.max(1, Math.round(span * 12)), "month")
  return plural(Math.round(span), "year")
}
