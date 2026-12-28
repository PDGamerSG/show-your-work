/** The five factors of our system, then five signals from textbooks. */
export const OUR_SIGNALS = [
  "trend",
  "carry",
  "value",
  "storm",
  "crowd",
] as const
export const TEXTBOOK_SIGNALS = [
  "average",
  "breakout",
  "losers",
  "strong",
  "interest",
] as const
export const SIGNALS = [...OUR_SIGNALS, ...TEXTBOOK_SIGNALS] as const
export type SignalId = (typeof SIGNALS)[number]

/** One whole system. Shares are in percent, so an address stays short and easy to read. */
export interface Settings {
  on: SignalId[]
  trend: string
  carry: number
  value: number
  valueYears: number
  storm: number
  crowd: number
  average: number
  breakout: number
  losers: string
  losersTop: number
  strong: number
  strongTop: number
  interest: number
  enter: number
  leave: number
  loss: number
  stop: number
  jump: number
  cap: number
  gross: number
  net: number
  cost: number
  out: string[]
}

type Kind<T> = {
  [K in keyof Settings]: Settings[K] extends T ? K : never
}[keyof Settings]
export type NumberKey = Kind<number>
export type ChoiceKey = "trend" | "losers" | "strong"

export interface Range {
  min: number
  max: number
  step: number
}

/** The ends and steps of every slider. */
export const RANGES: Record<Exclude<NumberKey, "strong">, Range> = {
  carry: { min: 0, max: 4, step: 0.25 },
  value: { min: 0, max: 20, step: 1 },
  valueYears: { min: 1, max: 5, step: 1 },
  storm: { min: 1.1, max: 2.5, step: 0.1 },
  crowd: { min: 60, max: 95, step: 5 },
  average: { min: 10, max: 250, step: 10 },
  breakout: { min: 10, max: 250, step: 10 },
  losersTop: { min: 1, max: 4, step: 1 },
  strongTop: { min: 1, max: 4, step: 1 },
  interest: { min: 1, max: 4, step: 1 },
  enter: { min: 1, max: 5, step: 1 },
  leave: { min: -3, max: 4, step: 1 },
  loss: { min: 0.1, max: 2, step: 0.1 },
  stop: { min: 1, max: 10, step: 0.5 },
  jump: { min: 0.5, max: 6, step: 0.5 },
  cap: { min: 5, max: 100, step: 5 },
  gross: { min: 25, max: 300, step: 25 },
  net: { min: 25, max: 300, step: 25 },
  cost: { min: 1, max: 3, step: 1 },
}

export const CHOICES: Record<ChoiceKey, { value: string; name: string }[]> = {
  trend: [
    { value: "1-2-3", name: "1, 2 and 3 months" },
    { value: "1-3-12", name: "1, 3 and 12 months" },
    { value: "3-6-12", name: "3, 6 and 12 months" },
    { value: "1", name: "1 month only" },
    { value: "12", name: "12 months only" },
  ],
  losers: [
    { value: "week", name: "A week" },
    { value: "month", name: "A month" },
  ],
  strong: [
    { value: "1", name: "1 month" },
    { value: "3", name: "3 months" },
    { value: "6", name: "6 months" },
    { value: "12", name: "12 months" },
  ],
}

const NUMBERS = Object.keys(RANGES) as (keyof typeof RANGES)[]
const KEYS: (keyof Settings)[] = [
  "on",
  ...(Object.keys(CHOICES) as ChoiceKey[]),
  ...NUMBERS,
  "out",
]

/** Which settings belong to a signal. They matter only while a signal that reads them is on. */
export const READS: Record<SignalId, (keyof Settings)[]> = {
  trend: ["trend"],
  carry: ["carry"],
  value: ["value", "valueYears"],
  // The storm vote goes against interest, so it needs the gap that counts as interest.
  storm: ["storm", "carry"],
  crowd: ["crowd"],
  average: ["average"],
  breakout: ["breakout"],
  losers: ["losers", "losersTop"],
  strong: ["strong", "strongTop"],
  interest: ["interest"],
}

/** The nearest value that the slider can show, or the usual one if it is not a number. */
export function onGrid(key: keyof typeof RANGES, asked: number, usual: number) {
  if (!Number.isFinite(asked)) return usual
  const { min, max, step } = RANGES[key]
  const at = Math.round((Math.min(max, Math.max(min, asked)) - min) / step)
  return Number((min + at * step).toFixed(4))
}

/** Closing at the opening votes would close every position the next day. */
export const lastLeave = (enter: number) => enter - 1

export function complete(ours: Settings, changes: Partial<Settings>): Settings {
  const s = { ...ours, ...changes }
  return { ...s, leave: Math.min(s.leave, lastLeave(s.enter)) }
}

/**
 * What an address asks for. It can hold anything, and what makes no sense becomes our own setting.
 * The closing votes may still be too high for the opening votes: `complete` lowers them for the
 * run, and the visitor's own choice stays here for when it fits again.
 */
export function readAsked(
  params: URLSearchParams,
  ours: Settings,
  currencies: string[]
): Settings {
  const changes: Record<string, unknown> = {}
  const list = (key: string, known: readonly string[]) => {
    const text = params.get(key)
    if (text === null) return
    const asked = text.split(".")
    changes[key] = known.filter((name) => asked.includes(name))
  }
  list("on", SIGNALS)
  list("out", currencies)
  for (const key of Object.keys(CHOICES) as ChoiceKey[]) {
    const found = CHOICES[key].find((c) => c.value === params.get(key))
    if (found)
      changes[key] = key === "strong" ? Number(found.value) : found.value
  }
  for (const key of NUMBERS) {
    const text = params.get(key)
    if (text !== null && text.trim() !== "")
      changes[key] = onGrid(key, Number(text), ours[key])
  }
  const s = { ...ours, ...(changes as Partial<Settings>) }
  // Somebody has to be left to trade.
  return s.out.length >= currencies.length ? { ...s, out: ours.out } : s
}

/** The settings that run. */
export const readSettings = (
  params: URLSearchParams,
  ours: Settings,
  currencies: string[]
) => complete(ours, readAsked(params, ours, currencies))

/**
 * True if the main page shows the final result of these very settings: our own system, and the
 * variants of these signals in src/lab/families.py, each traded alone at one vote.
 */
export function isPublished(s: Settings, ours: Settings): boolean {
  if (keyOf(s, ours) === "") return true
  const [id] = s.on
  if (s.on.length !== 1) return false
  const alone = { ...ours, on: [id], enter: 1 }
  for (const key of READS[id]) Object.assign(alone, { [key]: s[key] })
  if (keyOf(alone, ours) !== keyOf(s, ours)) return false
  return (
    {
      average: [20, 50, 100, 150, 200, 250].includes(s.average),
      breakout: [20, 100, 250].includes(s.breakout),
      losers: s.losersTop <= 3,
      strong: s.strongTop <= 3,
      interest: s.interest <= 3,
    }[id as string] ?? false
  )
}

const asText = (value: Settings[keyof Settings]) =>
  Array.isArray(value) ? value.join(".") : String(value)

/** The changes to an address that make it say this. Our own values are left out. */
export function toParams(s: Settings, ours: Settings) {
  return Object.fromEntries(
    KEYS.map((key) => {
      const text = asText(s[key])
      return [key, text === asText(ours[key]) ? null : text]
    })
  ) as Record<string, string | null>
}

/** One name for each system. Settings of a signal that is off do not make a new one. */
export function keyOf(s: Settings, ours: Settings): string {
  const read = new Set(s.on.flatMap((id) => READS[id]))
  const all = new Set(Object.values(READS).flat())
  const plain = { ...s } as Record<string, unknown>
  for (const key of all) if (!read.has(key)) plain[key] = ours[key]
  const params = toParams(plain as unknown as Settings, ours)
  return new URLSearchParams(
    Object.entries(params).filter((e): e is [string, string] => e[1] !== null)
  ).toString()
}
