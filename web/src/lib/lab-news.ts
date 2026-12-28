import { CURRENCY_NAMES } from "./day"
import { has, isObject, listOf, once, type Check } from "./data"
import { count, date, percent, plural } from "./format"

export type Trust = "official" | "two_owners" | "one_owner" | "none"
export type Action = "nothing" | "no_new" | "three_quarters" | "half"
export type Verdict = "agree" | "weaken" | "reject"
export type DeskId = "rules" | "dates" | "reader" | "team"

export interface Source {
  name: string
  kind: string
  owner: string
  published: string
}

export interface Card {
  kind: "card"
  id: string
  day: string
  currency: string
  type: string
  direction?: string
  event_day?: string
  summary: string
  sources: Source[]
  expires: string
  would_prove_wrong: string
}

interface Reply {
  kind: "review" | "taken_back"
  card: string
  day: string
  verdict?: Verdict
  reason: string
}

export interface Judged {
  status: "refused" | "taken back" | "not now" | "counts"
  reason: string
  trust: Trust | null
  /** What the playbook says before the sceptic answers. */
  table: Action
  action: Action
  until: string | null
}

export interface Day {
  today: string
  currency: string
  before: number
  wanted: number
  cards: Card[]
  reviews: Reply[]
  taken_back: Reply[]
}

export interface Case extends Day {
  id: string
  name: string
  expected: {
    status: Judged["status"]
    trust: Trust | null
    action: Action
    after: number
  }
  cards_expected: Judged[]
  desks: Record<DeskId, number>
}

export interface Rules {
  currencies: string[]
  types: { id: string; name: string; max_days: number; needs: string | null }[]
  voices: Record<string, string[]>
  trust: { id: Trust; name: string }[]
  /** From the least careful to the most careful. */
  actions: { id: Action; name: string; keep: number | null }[]
  playbook: Record<string, Record<Trust, Action>>
  desks: { id: DeskId; name: string }[]
  days_before: number
  source_age: number
  max_sources: number
  text: Record<string, number>
  card_fields: string[]
  orders: string
  hidden: string
}

export interface Row {
  n: number
  seen: string
  status: "accepted" | "refused"
  reason: string
  entry: Card | Reply
  link: string
}

export interface Found {
  /** The first row that does not fit, or null. */
  broken: number | null
  last: string
  matches_kept: boolean
}

export type Version = "written" | "changed" | "one_fixed" | "rebuilt"

export interface Edit {
  row: number
  before: string
  after: string
}

export interface Diary {
  rows: Row[]
  kept: string
  edit: Edit
  checks: Record<Version, Found>
  forged_in: number
}

export interface Who {
  id: string
  name: string
  sources: Omit<Source, "published">[]
}

export interface News {
  label: string
  rules: Rules
  who: Who[]
  cases: Case[]
  diary: Diary
  everything: { tried: number; grew: number; least_kept: number }
}

const isCase: Check = (v) => {
  if (
    !has("id", "name", "today", "currency", "reviews", "taken_back", "desks")(v)
  )
    return false
  const c = v as Case
  return (
    [c.before, c.wanted].every(Number.isFinite) &&
    Array.isArray(c.cards) &&
    c.cards.length > 0 &&
    listOf(has("id", "type", "summary", "sources", "expires"))(c.cards)
  )
}

const isNews: Check = (v) => {
  if (!has("label", "rules", "who", "cases", "diary", "everything")(v))
    return false
  const { rules, who, cases, diary, everything } = v as News
  return (
    has(
      "playbook",
      "voices",
      "text",
      "orders",
      "hidden",
      "card_fields"
    )(rules) &&
    listOf(has("id", "name", "max_days", "needs"))(rules.types) &&
    listOf(has("id", "name", "keep"))(rules.actions) &&
    listOf(has("id", "name"))(rules.trust) &&
    listOf(has("id", "name"))(rules.desks) &&
    rules.types.every((type) =>
      rules.trust.every((level) => level.id in (rules.playbook[type.id] ?? {}))
    ) &&
    listOf(has("id", "name", "sources"))(who) &&
    listOf(isCase)(cases) &&
    cases.length > 0 &&
    has("kept", "edit", "forged_in")(diary) &&
    listOf(has("n", "seen", "status", "reason", "entry", "link"))(diary.rows) &&
    has("tried", "grew", "least_kept")(everything)
  )
}

export const loadNews = () => once<News>("lab/news.json", isNews)

// ------------------------------------------------- the rules, as in src/lab/news.py

class Refused extends Error {}

function need(ok: boolean, why: string): asserts ok {
  if (!ok) throw new Refused(why)
}

const DAY_MS = 86_400_000
const addDays = (day: string, days: number) =>
  new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10)

/** Days are written year first, so comparing the text compares the days. */
function readDay(value: unknown, field: string): string {
  const why = `The field ${field} is not a real day`
  need(typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value), why)
  const time = Date.parse(value)
  need(!Number.isNaN(time) && addDays(value, 0) === value, why)
  return value
}

function checkText(rules: Rules, value: unknown, field: string) {
  const most = rules.text[field]
  need(
    typeof value === "string" &&
      /[^ ]/.test(value) &&
      Array.from(value).length <= most,
    `The field ${field} must have 1 to ${most} characters`
  )
  need(
    !new RegExp(rules.hidden).test(value),
    `The field ${field} has hidden characters`
  )
  const order = new RegExp(rules.orders, "i").exec(value)
  need(!order, `It gives orders to the reader: "${order?.[0]}"`)
}

function checkSources(rules: Rules, card: Card) {
  const { sources } = card
  need(
    Array.isArray(sources) &&
      sources.length >= 1 &&
      sources.length <= rules.max_sources,
    `It needs 1 to ${rules.max_sources} sources`
  )
  for (const source of sources) {
    need(
      isObject(source) &&
        Object.keys(source).sort().join() === "kind,name,owner,published",
      "A source needs a name, a kind, an owner and a publish day, and nothing else"
    )
    checkText(rules, source.name, "name")
    checkText(rules, source.owner, "owner")
    need(
      typeof source.kind === "string" &&
        Object.hasOwn(rules.voices, source.kind),
      "We do not know this kind of source"
    )
    const published = readDay(source.published, "published")
    need(published <= card.day, "A source is dated after the card")
    need(
      card.type === "rate_due" ||
        published >= addDays(card.day, -rules.source_age),
      `A source is more than ${rules.source_age} days older than the card`
    )
  }
}

/** Throws with the first thing that is wrong. */
function checkCard(rules: Rules, card: Card, today: string) {
  need(isObject(card) && card.kind === "card", "It is not a card")
  const type = rules.types.find((t) => t.id === card.type)
  need(Boolean(type), "We do not know this type of event")
  const { needs, max_days: longest } = type!
  const known = [...rules.card_fields, ...(needs ? [needs] : [])]
  const extra = Object.keys(card).find((field) => !known.includes(field))
  need(!extra, `It has a field we do not know: ${extra}`)
  const missing = known.find((field) => !(field in card))
  need(!missing, `A field is missing: ${missing}`)
  const day = readDay(card.day, "day")
  need(day <= today, "The card is dated in the future")
  const { currency } = card
  need(rules.currencies.includes(currency), "We do not trade this currency")
  const all = currency === "ALL"
  need(
    all === (type!.id === "market_shock" || (type!.id === "other" && all)),
    "A market shock is about ALL currencies. Other events are not"
  )
  const start = `${day}-${currency}-`
  need(
    typeof card.id === "string" &&
      card.id.startsWith(start) &&
      /^[0-9]{2}$/.test(card.id.slice(start.length)),
    "The id must be the day, the currency and two digits"
  )
  checkText(rules, card.summary, "summary")
  checkText(rules, card.would_prove_wrong, "would_prove_wrong")
  const expires = readDay(card.expires, "expires")
  need(expires > day, "The end day must come after the day of the card")
  need(
    expires <= addDays(day, longest),
    `The end day is more than ${longest} days away`
  )
  need(expires >= today, "The card has already run out")
  if (needs === "direction")
    need(
      card.direction === "up" || card.direction === "down",
      "The direction must be up or down"
    )
  if (needs === "event_day") {
    const event = readDay(card.event_day, "event_day")
    need(
      day <= event && event <= expires,
      "The decision must fall between the card's day and its end"
    )
  }
  checkSources(rules, card)
}

/** Only the owners of the sources count. Two papers with one owner are one voice. */
export function trustOf(rules: Rules, sources: Omit<Source, "published">[]) {
  const voices = sources.filter((s) => rules.voices[s.kind]?.includes(s.owner))
  if (voices.some((s) => s.kind === "official")) return "official"
  const owners = new Set(voices.map((s) => s.owner)).size
  return owners >= 2 ? "two_owners" : owners === 1 ? "one_owner" : "none"
}

/** The sceptic can only make an action weaker. */
function soften(action: Action, verdict: Verdict | null): Action {
  if (verdict === "reject") return "nothing"
  return verdict === "weaken" && action === "half" ? "three_quarters" : action
}

function weekdaysBefore(day: string, days: number): string {
  let left = days
  let found = day
  while (left > 0) {
    found = addDays(found, -1)
    if (![0, 6].includes(new Date(found).getUTCDay())) left -= 1
  }
  return found
}

/** The first and the last day on which an accepted card counts. */
function windowOf(rules: Rules, card: Card): [string, string] {
  if (card.type !== "rate_due") return [card.day, card.expires]
  const event = card.event_day!
  const start = weekdaysBefore(event, rules.days_before)
  return [start > card.day ? start : card.day, event]
}

export function judge(
  rules: Rules,
  card: Card,
  verdict: Verdict | null,
  takenBack: string | null,
  today: string
): Judged {
  const found: Judged = {
    status: "refused",
    reason: "",
    trust: null,
    table: "nothing",
    action: "nothing",
    until: null,
  }
  try {
    checkCard(rules, card, today)
  } catch (error) {
    if (!(error instanceof Refused)) throw error
    return { ...found, reason: error.message }
  }
  found.trust = trustOf(rules, card.sources)
  found.table = rules.playbook[card.type][found.trust]
  const [first, last] = windowOf(rules, card)
  found.until = last
  if (takenBack !== null && takenBack <= today)
    return { ...found, status: "taken back" }
  if (today < first || today > last) return { ...found, status: "not now" }
  return { ...found, status: "counts", action: soften(found.table, verdict) }
}

const careOf = (rules: Rules, action: Action) =>
  rules.actions.findIndex((a) => a.id === action)

/** Two cards never add up. The most careful one wins. */
const mostCareful = (rules: Rules, actions: Action[]) =>
  actions.reduce<Action>(
    (most, a) => (careOf(rules, a) > careOf(rules, most) ? a : most),
    "nothing"
  )

/** The news sets a limit on the size. So the rules can always close or shrink a position. */
export function sizeAfter(
  rules: Rules,
  before: number,
  wanted: number,
  action: Action
): number {
  const { keep } = rules.actions[careOf(rules, action)]
  if (keep === null) return wanted
  if (before * wanted <= 0) return 0
  const size = Math.min(Math.abs(wanted), keep * Math.abs(before))
  return Number((wanted > 0 ? size : -size).toFixed(6))
}

export function decide(rules: Rules, day: Day, desk: DeskId = "team") {
  const cards = day.cards.map((card) => {
    const about = (r: Reply) => r.card === card.id
    const verdict = day.reviews.find(about)?.verdict ?? null
    const back = day.taken_back.find(about)?.day ?? null
    return judge(rules, card, desk === "team" ? verdict : null, back, day.today)
  })
  const used = cards.filter(
    (_, i) =>
      desk === "reader" ||
      desk === "team" ||
      (desk === "dates" && day.cards[i].type === "rate_due")
  )
  const action = mostCareful(
    rules,
    used.map((card) => card.action)
  )
  const after = sizeAfter(rules, day.before, day.wanted, action)
  return { cards, action, after }
}

/** The visitor's version of a day: other people report the first card, or the sceptic says more. */
export function changeDay(
  day: Day,
  who: Who | undefined,
  verdict: Verdict | null
): Day {
  const [main, ...others] = day.cards
  const { published } = main.sources[0]
  const sources = who?.sources.map((s) => ({ ...s, published }))
  return {
    ...day,
    cards: [{ ...main, sources: sources ?? main.sources }, ...others],
    reviews: verdict
      ? [
          {
            kind: "review",
            card: main.id,
            day: main.day,
            verdict,
            reason: "Your pick.",
          },
        ]
      : [],
  }
}

/** Which of the offered answers to "who reports it" the card was written with. */
export const whoWrote = (n: News, card: Card): string =>
  n.who.find(
    (who) =>
      who.sources.map((s) => s.name).join() ===
      card.sources.map((s) => s.name).join()
  )?.id ?? ""

// ------------------------------------------------------------------- the diary

/** The fingerprint of a row. It covers the fingerprint of the row before it. */
async function linkOf(previous: string, row: Row): Promise<string> {
  const text = JSON.stringify([
    previous,
    row.n,
    row.seen,
    row.status,
    row.reason,
    row.entry,
  ])
  const bytes = new TextEncoder().encode(text)
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))
  return Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join("")
}

/** Works out every fingerprint again and names the first row that does not fit. */
export async function checkDiary(rows: Row[], kept: string): Promise<Found> {
  const last = rows.at(-1)?.link ?? ""
  let previous = ""
  let broken: number | null = null
  for (const [i, row] of rows.entries()) {
    if (row.n !== i + 1 || (await linkOf(previous, row)) !== row.link) {
      broken = i + 1
      break
    }
    previous = row.link
  }
  return { broken, last, matches_kept: last === kept }
}

/** A cheat's work: one old card changed, then no fingerprint mended, one of them, or all. */
export async function forge(diary: Diary, version: Version): Promise<Row[]> {
  const rows = structuredClone(diary.rows)
  if (version === "written") return rows
  const { row: n, before, after } = diary.edit
  const card = rows[n - 1].entry as Card
  card.summary = card.summary.replace(before, after)
  if (version === "changed") return rows
  const end = version === "one_fixed" ? n : rows.length
  for (let i = version === "one_fixed" ? n - 1 : 0; i < end; i++)
    rows[i].link = await linkOf(rows[i - 1]?.link ?? "", rows[i])
  return rows
}

// ------------------------------------------------------------------- the words

const nameIn = (list: { id: string; name: string }[], id: string) =>
  list.find((item) => item.id === id)?.name ?? id

export const typeName = (n: News, id: string) => nameIn(n.rules.types, id)
export const actionName = (n: News, id: Action) => nameIn(n.rules.actions, id)
export const trustName = (n: News, id: Trust | null) =>
  id ? nameIn(n.rules.trust, id) : "Not worked out"

export const currencyName = (code: string) =>
  code === "ALL" ? "All currencies" : (CURRENCY_NAMES[code] ?? code)

/** -0.16 -> "Sell, 16%". The word says the side, so the colour does not have to. */
export const sizeWords = (size: number) =>
  size === 0
    ? "None"
    : `${size > 0 ? "Buy" : "Sell"}, ${percent(Math.abs(size), 1).replace(".0%", "%")}`

/** -0.16 -> "a sell of 16%", for use inside a sentence */
const aSize = (size: number) =>
  size === 0
    ? "no position"
    : sizeWords(size)
        .toLowerCase()
        .replace(/^(buy|sell),/, "a $1 of")

export function newsTitle(n: News): string {
  const { grew, tried } = n.everything
  return grew === 0
    ? "News can make a position smaller, and never bigger"
    : `News made a position bigger in ${count(grew)} of ${count(tried)} tries`
}

export const triedSentence = ({ everything: e }: News) =>
  `We tried every type, source, answer and a range of sizes: ${count(e.tried)} mixes. The news made the position bigger in ${count(e.grew)} of them, and never kept less than ${percent(e.least_kept, 0)} of a position that the rules wanted to keep.`

/** Why the first card may do what it does. */
export function whySentence(
  n: News,
  judged: Judged,
  verdict: Verdict | null,
  takenBack: string | null
): string {
  const { status, reason, trust, table } = judged
  if (status === "refused")
    return `The desk refuses this card. ${reason}. It stays in the diary and changes nothing.`
  if (status === "taken back")
    return `The desk took this card back on ${date(takenBack)}. It stays in the diary and no longer counts.`
  if (status === "not now") return "This card does not count today."
  if (table === "nothing" && trust !== "none")
    return "The playbook does nothing for this type of event."
  if (table === "nothing")
    return "We know none of its sources, so the card changes nothing. If it could, anyone with a web page could stop our trades."
  if (verdict === "reject")
    return "The sceptic rejects this card, so it changes nothing."
  if (verdict === "weaken")
    return table === "half"
      ? "The playbook says half size. The sceptic has doubts, so only half of that cut is made."
      : "The sceptic has doubts. But the card only blocks a bigger position, and there is no weaker form of that."
  if (table === "no_new" && trust !== "one_owner")
    return `A planned decision only blocks a bigger position, from ${n.rules.days_before} weekdays before it until the day itself.`
  return trust === "one_owner"
    ? "Only one owner reports it, so the card may block a bigger position but not cut the one we have."
    : "It is confirmed, so the card may cut the position. It also blocks a new one."
}

export function resultSentence(
  day: Day,
  answer: { action: Action; after: number },
  on: boolean
): string {
  const { before, wanted } = day
  const rules = `The plain rules want ${aSize(wanted)}`
  if (!on) return `The news desk is off. ${rules}, and that is what they get.`
  if (answer.after === wanted) return `${rules}, and the news changes nothing.`
  return answer.after === before
    ? `${rules}. The position stays at ${aSize(before)}.`
    : `${rules}. The news allows ${aSize(answer.after)}.`
}

/** What a row of the diary is about, in a few words. */
export function rowWords(n: News, row: Row): string {
  const { entry } = row
  if (entry.kind === "card")
    return `${typeName(n, entry.type)}, ${entry.currency === "ALL" ? "all currencies" : entry.currency}`
  const code = entry.card.split("-")[3]
  const about = code === "ALL" ? "all currencies" : code
  return entry.kind === "review"
    ? `Sceptic on ${about}: ${entry.verdict}`
    : `Card on ${about} taken back`
}

export const shortLink = (link: string) => `${link.slice(0, 8)}…`

/** What the two tests say about one version of the diary. */
export function diaryWords(d: Diary, version: Version, found: Found): string[] {
  const rows = plural(d.rows.length, "row")
  if (found.broken !== null)
    return [
      `The chain breaks at row ${found.broken}.`,
      version === "changed"
        ? `Someone changed "${d.edit.before}" to "${d.edit.after}" in that card. The words no longer give the fingerprint on the row. A new fingerprint for this row alone would break row ${d.checks.one_fixed.broken}.`
        : "A row no longer gives its own fingerprint.",
    ]
  return found.matches_kept
    ? [
        `All ${rows} fit.`,
        "Each fingerprint covers its own row and the fingerprint before it. The last one is the same as the one kept elsewhere.",
      ]
    : [
        `All ${rows} fit, and the diary is still false.`,
        `The same card is changed, and then every fingerprint is worked out again. The file alone shows nothing wrong. Only the last fingerprint, kept by somebody else, does not match.`,
      ]
}
