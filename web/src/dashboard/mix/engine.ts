import type { Balances, Mix, Numbers, Parts, Way, YearlyParts } from "./data"

const WEEKS_A_YEAR = 52

export type Split = Parts | YearlyParts
export type Reset = "monthly" | "never"

const unit = (day: string, length: number) => day.slice(0, length)
const endsUnit = (dates: string[], i: number, length: number) =>
  i === dates.length - 1 ||
  unit(dates[i], length) !== unit(dates[i + 1], length)

/**
 * The balance of a mix, starting at 1. Money moves at the close of a month's last day, or never.
 * A new split for a year starts at the close of the year before.
 */
export function mixed(b: Balances, split: Split, reset: Reset): number[] {
  const yearly = !Array.isArray(split)
  const partsAt = (row: number) => {
    const parts = yearly ? split[unit(b.dates[row], 4)] : split
    const sum = parts.reduce((a, x) => a + x, 0)
    return parts.map((x) => x / sum)
  }
  const result = [1]
  let start = 0
  for (let end = 1; end < b.dates.length; end++) {
    const moves =
      end === b.dates.length - 1 ||
      (reset === "monthly" && endsUnit(b.dates, end, 7)) ||
      (yearly && endsUnit(b.dates, end, 4))
    if (!moves) continue
    const parts = partsAt(end)
    for (let row = start + 1; row <= end; row++) {
      let growth = 0
      for (let i = 0; i < parts.length; i++)
        if (parts[i] !== 0)
          growth += (parts[i] * b.balance[i][row]) / b.balance[i][start]
      result.push(result[start] * growth)
    }
    start = end
  }
  return result
}

/** The returns between the rows that `use` keeps. The first is measured from the start. */
function steps(balance: number[], use: (row: number) => boolean): number[] {
  let before = balance[0]
  const found: number[] = []
  balance.forEach((value, row) => {
    if (!use(row)) return
    found.push(value / before - 1)
    before = value
  })
  return found
}

export function numbers(b: Balances, balance: number[]): Numbers {
  const weekly = steps(balance, (row) => b.week_ends[row] === 1)
  const mean = weekly.reduce((a, x) => a + x, 0) / weekly.length
  const spread = weekly.reduce((a, x) => a + (x - mean) ** 2, 0)
  let peak = 0
  let fall = 0
  for (const value of balance) {
    peak = Math.max(peak, value)
    fall = Math.min(fall, value / peak - 1)
  }
  const ends = (row: number) => endsUnit(b.dates, row, 4)
  const years = b.dates.filter((_, row) => ends(row)).map((d) => unit(d, 4))
  const made = steps(balance, ends)
  const worst = made.indexOf(Math.min(...made))
  return {
    total: balance[balance.length - 1] - 1,
    swing: Math.sqrt((spread / (weekly.length - 1)) * WEEKS_A_YEAR),
    fall,
    worst_year: [Number(years[worst]), made[worst]],
  }
}

/** Whole percents that add up to 100. The largest remainders are rounded up. */
export function wholePercents(values: number[], total = 100): number[] {
  const sum = values.reduce((a, x) => a + x, 0)
  if (sum <= 0) return values.map(() => 0)
  const exact = values.map((x) => (x / sum) * total)
  const whole = exact.map((x) => Math.floor(x + 1e-9))
  const left = total - whole.reduce((a, x) => a + x, 0)
  exact
    .map((x, i) => ({ i, rest: x - whole[i] }))
    .sort((a, b) => b.rest - a.rest || a.i - b.i)
    .slice(0, left)
    .forEach(({ i }) => whole[i]++)
  return whole
}

/**
 * Set one part, in percent. The others share the rest in proportion to their size.
 * With no others in the mix, the rest goes to cash, which is the last account.
 * Cash itself hands it to the first account, our own system.
 */
export function setPart(base: number[], at: number, percent: number): number[] {
  const wanted = Math.min(100, Math.max(0, Math.round(percent)))
  const others = base.map((x, i) => (i === at ? 0 : x))
  if (others.every((x) => x <= 0)) {
    const cash = base.length - 1
    others[at === cash ? 0 : cash] = 1
  }
  const next = wholePercents(others, 100 - wanted)
  next[at] = wanted
  return next
}

/** "ours.60-cash.40" in the address. */
export function writeParts(mix: Mix, percents: number[]): string {
  return percents
    .flatMap((x, i) => (x > 0 ? [`${mix.systems[i].id}.${x}`] : []))
    .join("-")
}

/** Null when the text does not name systems with whole percents that add up to 100. */
export function readParts(mix: Mix, text: string | null): number[] | null {
  if (!text) return null
  const percents = mix.systems.map(() => 0)
  for (const piece of text.split("-")) {
    const [, id, amount] = /^(\w+)\.(\d{1,3})$/.exec(piece) ?? []
    const at = mix.systems.findIndex((s) => s.id === id)
    if (at < 0 || percents[at] > 0) return null
    percents[at] = Number(amount)
  }
  return percents.reduce((a, x) => a + x, 0) === 100 ? percents : null
}

export interface Choice {
  /** Null when the visitor set the parts. */
  way: Way | null
  /** Whole percents that the visitor set. */
  own: number[] | null
  yearly: boolean
  /** The year of the parts on show, for a split that changes every January. */
  year: string
  reset: Reset
  /** The split that was locked before the visitor saw its final years. */
  locked: Locked | null
}

export interface Locked {
  own: number[]
  reset: Reset
}

const NEVER = "~never"

export function writeLock(mix: Mix, { own, reset }: Choice): string | null {
  return own && writeParts(mix, own) + (reset === "never" ? NEVER : "")
}

function readLock(mix: Mix, text: string | null): Locked | null {
  const never = text?.endsWith(NEVER) ?? false
  const own = readParts(mix, never ? text!.slice(0, -NEVER.length) : text)
  return own && { own, reset: never ? "never" : "monthly" }
}

/**
 * May this choice show its final years? Nobody tunes a fixed way, so it may. A visitor's own
 * split must be locked first, and a change after that is marked.
 */
export function lookOf({
  own,
  reset,
  locked,
}: Choice): "fixed" | "closed" | "locked" | "changed" {
  if (!own) return "fixed"
  if (!locked) return "closed"
  const same = locked.reset === reset && locked.own.join() === own.join()
  return same ? "locked" : "changed"
}

/** Reads the address. Anything it cannot use falls back to the best split in practice. */
export function readChoice(mix: Mix, params: URLSearchParams): Choice {
  const own = readParts(mix, params.get("parts"))
  const find = (id: string | null) => mix.ways.find((w) => w.id === id)
  const way = own ? null : (find(params.get("way")) ?? find("fitted")!)
  const years = Object.keys(way?.yearly ?? {})
  const asked = params.get("year") ?? ""
  return {
    way,
    own,
    yearly: params.get("fit") === "yearly" && years.length > 0,
    year: years.includes(asked) ? asked : (years.at(-1) ?? ""),
    reset: params.get("reset") === "never" ? "never" : "monthly",
    locked: readLock(mix, params.get("locked")),
  }
}

/** What the mix trades with. */
export function splitOf(choice: Choice): Split {
  if (choice.own) return choice.own.map((x) => x / 100)
  const way = choice.way!
  return choice.yearly ? way.yearly! : way.parts
}

/** One part for each system in percent, to show and to change. */
export function shownParts(choice: Choice): number[] {
  if (choice.own) return choice.own
  const split = splitOf(choice)
  const parts = Array.isArray(split) ? split : split[choice.year]
  return parts.map((x) => x * 100)
}

export const nameOf = (choice: Choice) => choice.way?.name ?? "Your mix"

export interface Bin {
  from: number
  count: number
}

/** Counts for bars of one width. `from` is the left edge of each. */
export function bins(values: number[], width: number): Bin[] {
  const found = new Map<number, number>()
  for (const v of values) {
    const k = Math.floor(v / width + 1e-9)
    found.set(k, (found.get(k) ?? 0) + 1)
  }
  const keys = [...found.keys()]
  const low = Math.min(...keys)
  return Array.from({ length: Math.max(...keys) - low + 1 }, (_, i) => ({
    from: Number(((low + i) * width).toFixed(6)),
    count: found.get(low + i) ?? 0,
  }))
}
