import { AHEAD, CURRENCY_NAMES, FACTORS } from "./day"
import type {
  Backers,
  CallDay,
  CallPool,
  Choosing,
  Classroom,
  Crash,
  CrashCase,
  Crashes,
  Days,
  Delay,
  Dollar,
  DollarRun,
  Drill,
  Edge,
  Entries,
  Envelope,
  Equity,
  Factor,
  FireDrill,
  Index,
  KnownFactors,
  KnownFit,
  Noticing,
  Late,
  Limit,
  Limits,
  LeavingOut,
  Lineup,
  Money,
  Month,
  Peeking,
  Period,
  SameMoney,
  RealOrder,
  Receipt,
  Refused,
  RulesOff,
  RefusedRun,
  Story,
  Summary,
  Teams,
  Tuning,
  Trade,
  Waiting,
  WorseFills,
  Year,
  YourTrade,
} from "./types"
import { RULE_NAMES } from "./rules-off"

/** What went wrong, in words a visitor can act on. */
export class DataError extends Error {
  readonly kind: "missing" | "network" | "broken"
  readonly path: string

  constructor(kind: DataError["kind"], path: string, message: string) {
    super(message)
    this.name = "DataError"
    this.kind = kind
    this.path = path
  }
}

export type Check = (value: unknown) => boolean

export const isObject: Check = (v) =>
  typeof v === "object" && v !== null && !Array.isArray(v)
export const has =
  (...keys: string[]): Check =>
  (v) =>
    isObject(v) && keys.every((key) => key in (v as object))
export const listOf =
  (check: Check): Check =>
  (v) =>
    Array.isArray(v) && v.every(check)

/** The lineup must have six curves and an answer that points at one of them. */
const isLineup: Check = (v) => {
  if (!has("factor", "dates", "curves", "real_index", "all_fakes")(v))
    return false
  const { curves, real_index } = v as Lineup
  return (
    Array.isArray(curves) && curves.length === 6 && Boolean(curves[real_index])
  )
}

/** Every mix of the knobs needs a result in both periods. */
const isTuning: Check = (v) => {
  if (!has("label", "knobs", "ours", "outcome", "other_sets")(v)) return false
  const { knobs, ours, development, final } = v as Tuning
  if (!listOf(has("setting", "values"))(knobs)) return false
  const mixes = knobs.reduce((n, knob) => n * knob.values.length, 1)
  return (
    ours < mixes &&
    [development, final].every((period) =>
      [period?.returns, period?.trades, period?.falls].every(
        (list) => Array.isArray(list) && list.length === mixes
      )
    )
  )
}

const isLeavingOut: Check = (v) => {
  if (!has("label", "whole", "currencies", "years", "trades")(v)) return false
  const { whole, currencies, years, trades } = v as LeavingOut
  const isRange = has("yearly", "low", "high")
  return (
    has("total_return", "trades")(whole) &&
    isRange(whole) &&
    listOf(has("currency", "total_return", "trades"))(currencies) &&
    listOf(has("year"))(years) &&
    listOf(isRange)(years) &&
    has("count", "net", "make_up_profit", "without_both")(trades)
  )
}

const isWaiting: Check = (v) =>
  has("label", "end", "end_balance", "start_days", "never", "middle_days")(v) &&
  has("days_below_high", "longest_below_high")(v) &&
  listOf(has("date", "balance", "ahead", "days", "deepest", "deepest_date"))(
    (v as Waiting).starts
  )

const isCallDay: Check = (value) => {
  if (!isObject(value)) return false
  const row = value as CallDay
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(row.date) &&
    /^[A-Z]{3}$/.test(row.currency) &&
    Array.isArray(row.readings) &&
    row.readings.length === 5 &&
    row.readings.every((text) => typeof text === "string") &&
    ["BUY", "SELL", "STAY OUT"].includes(row.action) &&
    typeof row.gate === "string" &&
    Number.isFinite(row.next_20)
  )
}

const isCallPool: Check = (value) => {
  if (!isObject(value)) return false
  const pool = value as CallPool
  return (
    typeof pool.label === "string" &&
    Number.isSafeInteger(pool.seed) &&
    pool.ahead === AHEAD &&
    Number.isInteger(pool.trades) &&
    Number.isInteger(pool.hits) &&
    pool.hits >= 0 &&
    pool.hits <= pool.trades &&
    [pool.opened, pool.stayed, pool.refused].every(listOf(isCallDay)) &&
    pool.opened.every((row) => row.action !== "STAY OUT") &&
    pool.stayed.every(
      (row) => row.action === "STAY OUT" && row.gate === "OK"
    ) &&
    pool.refused.every((row) => row.action === "STAY OUT" && row.gate !== "OK")
  )
}

const isTrade: Check = (value) => {
  if (!isObject(value)) return false
  const trade = value as Trade
  return (
    /^[A-Z]{3}$/.test(trade.currency) &&
    ["BUY", "SELL"].includes(trade.side) &&
    [trade.opened, trade.closed].every((day) =>
      /^\d{4}-\d{2}-\d{2}$/.test(day)
    ) &&
    [
      trade.net_pnl,
      trade.return_on_equity,
      trade.planned_loss,
      trade.days,
    ].every(Number.isFinite) &&
    typeof trade.exit_reason === "string"
  )
}

const isDate = (v: unknown) =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)
const isWeights: Check = (v) =>
  isObject(v) &&
  Object.entries(v as object).every(
    ([code, value]) =>
      Object.hasOwn(CURRENCY_NAMES, code) && Number.isFinite(value)
  )

const isCase: Check = (v) => {
  if (!isObject(v)) return false
  const c = v as CrashCase
  return (
    isWeights(c.held) &&
    isWeights(c.worst_positions) &&
    isDate(c.worst_date) &&
    Number.isInteger(c.days) &&
    c.days > 0 &&
    [c.actual, c.middle, c.worst, c.over].every(Number.isFinite) &&
    c.over >= 0 &&
    c.over <= 1
  )
}

const isCrash: Check = (v) => {
  if (!isObject(v)) return false
  const e = v as Crash
  return (
    typeof e.name === "string" &&
    typeof e.currency === "string" &&
    (e.period === "final" || e.period === "development") &&
    isDate(e.start) &&
    isDate(e.end) &&
    isWeights(e.moves) &&
    Object.keys(e.moves).length === Object.keys(CURRENCY_NAMES).length &&
    Number.isFinite(e.moves[e.currency]) &&
    isCase(e.on) &&
    isCase(e.off)
  )
}

const isLimit: Check = (v) => {
  if (!isObject(v)) return false
  const r = v as Limit
  return (
    typeof r.name === "string" &&
    typeof r.note === "string" &&
    isDate(r.date) &&
    [r.limit, r.peak, r.used].every(Number.isFinite) &&
    r.limit > 0 &&
    r.used >= 0
  )
}

const isDollarRun: Check = (v) => {
  if (!isObject(v)) return false
  const r = v as DollarRun
  return (
    isDate(r.decision) &&
    isDate(r.date) &&
    r.decision < r.date &&
    [r.before, r.planned, r.after].every((x) => Number.isFinite(x) && x >= 0) &&
    Number.isInteger(r.days) &&
    r.days > 0 &&
    listOf((c) => typeof c === "string" && Object.hasOwn(CURRENCY_NAMES, c))(
      r.closed
    )
  )
}

const isRefusedRun: Check = (v) => {
  if (!isObject(v)) return false
  const r = v as RefusedRun
  return (
    Object.hasOwn(CURRENCY_NAMES, r.currency) &&
    ["BUY", "SELL"].includes(r.side) &&
    ["NO_ROOM", "COOLING_OFF"].includes(r.reason) &&
    isDate(r.first) &&
    isDate(r.last) &&
    r.first <= r.last &&
    Number.isInteger(r.days) &&
    r.days > 0 &&
    Number.isInteger(r.net_votes) &&
    r.net_votes > 0 === (r.side === "BUY") &&
    (r.next_20 === null || Number.isFinite(r.next_20))
  )
}

/** Every refused order belongs to one run, so the days must add up to the counts. */
const isRefused: Check = (v) => {
  if (!labelled(v)) return false
  const { ahead, no_room, cooling_off, cut_to_fit, runs } = v as Refused
  if (ahead !== AHEAD || !listOf(isRefusedRun)(runs)) return false
  const refused = (reason: RefusedRun["reason"]) =>
    runs.reduce((n, run) => n + (run.reason === reason ? run.days : 0), 0)
  return (
    Number.isInteger(cut_to_fit) &&
    refused("NO_ROOM") === no_room &&
    refused("COOLING_OFF") === cooling_off
  )
}

const isDelay: Check = (v) => {
  if (!isObject(v)) return false
  const s = v as Delay
  return (
    Number.isInteger(s.first) &&
    Number.isInteger(s.last) &&
    s.first >= 0 &&
    s.last >= s.first &&
    Number.isFinite(s.total)
  )
}

const labelled = (v: unknown) =>
  has("label")(v) && typeof (v as { label: unknown }).label === "string"

/** Every size needs both runs, with one point for each month. */
const isFireDrill: Check = (v) => {
  if (!labelled(v) || !has("months", "sizes")(v)) return false
  const { months, sizes } = v as FireDrill
  return (
    Array.isArray(months) &&
    listOf(has("times", "with", "without", "fired"))(sizes) &&
    sizes.every(
      (size) =>
        [size.with, size.without].every(
          (run) =>
            [run.total_return, run.largest_fall].every(Number.isFinite) &&
            run.path?.length === months.length
        ) && listOf(has("limit", "line", "dates", "reached"))(size.fired)
    )
  )
}

const isRulesRun = (v: unknown) =>
  isObject(v) &&
  ["total_return", "largest_fall", "worst_trade", "trades"].every((key) =>
    Number.isFinite((v as Record<string, unknown>)[key])
  )

const isRulesOff: Check = (v) => {
  if (!labelled(v)) return false
  const { ours, rows } = v as RulesOff
  return (
    isRulesRun(ours) &&
    Array.isArray(rows) &&
    rows.every(
      (row) =>
        isRulesRun(row) &&
        row.rule in RULE_NAMES &&
        Number.isInteger(row.acted) &&
        typeof row.same === "boolean"
    )
  )
}

const isEdge = (v: unknown) =>
  isObject(v) &&
  Number.isFinite((v as Edge).edge) &&
  (v as Edge).noticed >= 0 &&
  (v as Edge).noticed <= 1

const isNoticing: Check = (v) => {
  if (!labelled(v)) return false
  const n = v as Noticing
  return (
    [n.periods, n.years, n.often, n.needed].every(Number.isFinite) &&
    isEdge(n.target) &&
    Array.isArray(n.rows) &&
    n.rows.length > 1 &&
    n.rows.every(isEdge)
  )
}

const isEntries: Check = (v) => {
  if (!labelled(v)) return false
  const { by_trade } = v as Entries
  return (
    isObject(by_trade) &&
    Object.entries(by_trade).every(
      ([key, entry]) =>
        /^\d{4}-\d{2}-\d{2}-[A-Z]{3}$/.test(key) &&
        isObject(entry) &&
        isDate(entry.decided) &&
        entry.decided < key.slice(0, 10) &&
        Array.isArray(entry.votes) &&
        entry.votes.length === FACTORS.length &&
        entry.votes.every((vote) => [-1, 0, 1].includes(vote)) &&
        entry.net_votes === entry.votes.reduce((sum, vote) => sum + vote, 0) &&
        typeof entry.sentence === "string" &&
        entry.sentence.length > 0
    )
  )
}

const isChoosing: Check = (v) => {
  if (!labelled(v) || !has("dollar", "choosing", "charges", "net")(v))
    return false
  const { dollar, choosing, hat } = v as Choosing
  return (
    [dollar, choosing].every(has("total", "low", "high")) &&
    has("tries", "middle", "as_good")(hat)
  )
}

const isKnownFit: Check = (v) => {
  if (!isObject(v)) return false
  const { explained, left, low, high, t } = v as KnownFit
  return (
    [explained, left, low, high, t].every(Number.isFinite) &&
    explained >= 0 &&
    explained <= 1 &&
    low <= left &&
    left <= high
  )
}

const isKnownFactors: Check = (v) => {
  if (!labelled(v) || !isKnownFit(v)) return false
  const { baskets, daily, slower_momentum, holding } = v as KnownFactors
  return (
    listOf(has("name", "yearly", "weight", "t"))(baskets) &&
    isKnownFit(daily) &&
    isKnownFit(slower_momentum) &&
    isObject(holding) &&
    [holding.middle, holding.average, holding.traded_a_year].every(
      Number.isFinite
    )
  )
}

const isWorseFills: Check = (v) =>
  labelled(v) &&
  has("charged", "gone_at")(v) &&
  listOf(has("extra", "total_return"))((v as WorseFills).rows) &&
  (v as WorseFills).rows.length > 1

const isRealOrder = has(
  "filled",
  "side",
  "euros",
  "dollars",
  "charge",
  "charge_bp",
  "largest_any"
)
const isSameMoney: Check = (v) =>
  labelled(v) &&
  listOf(has("name", "exposure", "total_return"))((v as SameMoney).rows)

/** Files that were added after the final test, by another command. */
const ADDED_LATER =
  /(backers|calls|choosing|crashes|entries|fire_drill|known_factors|late|leaving_out|limits|noticing|peeking|real_order|receipt|refused|rules_off|same_money|teams|tuning|waiting|worse_fills|your_trade)\.json$/

function missing(path: string) {
  const command = ADDED_LATER.test(path) ? "afterwards" : "showwork web"
  return new DataError(
    "missing",
    path,
    `data/${path} is not here. Run "${command}" to write it.`
  )
}

/** Every cut needs a real price, and a made-up one for each cut after it. */
const isPeeking: Check = (v) => {
  if (!has("label", "prices", "cuts", "honest", "cheats")(v)) return false
  const { prices, cuts, cheats } = v as Peeking
  return (
    listOf(has("date", "decisions", "cheats_changed", "path"))(cuts) &&
    listOf(has("fixings", "reach", "caught", "development", "final"))(cheats) &&
    cuts.length === prices.length &&
    cuts.every((cut, i) => cut.path.length === cuts.length - i - 1)
  )
}

/** Every file needs a full fingerprint, or a match would mean nothing. */
const isReceipt: Check = (v) => {
  if (!labelled(v)) return false
  const r = v as Receipt
  return (
    [r.run_url, r.started, r.finished, r.commit, r.system].every(
      (text) => typeof text === "string"
    ) &&
    [r.bytes, r.zipped_under_mb].every(Number.isFinite) &&
    listOf((name) => typeof name === "string")(r.not_served) &&
    listOf(has("path", "sha256"))(r.files) &&
    r.files.length > 0 &&
    r.files.every((file) => /^[0-9a-f]{64}$/.test(file.sha256))
  )
}

const isTeams: Check = (v) =>
  has("label", "votes_needed", "teams")(v) &&
  listOf(has("factors", "development", "final"))((v as Teams).teams)

const isYourTrade: Check = (v) => {
  if (!labelled(v)) return false
  const t = v as YourTrade
  return (
    [
      t.balance,
      t.days,
      t.planned_loss,
      t.stress_loss,
      t.position_cap,
      t.stop_moves,
    ].every((x) => Number.isFinite(x) && x > 0) &&
    t.currencies?.length > 0 &&
    t.currencies.every(
      (c) =>
        Object.hasOwn(CURRENCY_NAMES, c.code) &&
        [c.jump, c.cost, c.moves?.calm, c.moves?.usual, c.moves?.rough].every(
          (x) => Number.isFinite(x) && x > 0
        )
    )
  )
}

/** A page in a folder of its own says where the data is. */
export const dataUrl = (path: string) =>
  `${document.documentElement.dataset.root ?? import.meta.env.BASE_URL}data/${path}`

declare global {
  interface Window {
    /** Filled by public/early.js, before this script runs. */
    earlyFiles?: Record<string, Promise<Response>>
  }
}

/** Files asked for before a part of the page needs them. */
const early = new Map<string, Promise<Response>>()

/** Fetch a file ahead of the click that needs it. A failure is left for the real read to report. */
export function fetchEarly(path: string) {
  if (kept.has(path) || early.has(path) || window.earlyFiles?.[path]) return
  const answer = fetch(dataUrl(path), { priority: "low" })
  early.set(path, answer)
  answer.catch(() => early.delete(path))
}

async function read<T>(path: string, check: Check): Promise<T> {
  let response: Response
  try {
    const ahead = early.get(path) ?? window.earlyFiles?.[path]
    early.delete(path)
    delete window.earlyFiles?.[path]
    response = await (ahead ?? fetch(dataUrl(path)))
  } catch {
    throw new DataError(
      "network",
      path,
      `The file data/${path} could not be loaded. Check your connection, then try again.`
    )
  }
  if (response.status === 404) {
    throw missing(path)
  }
  if (!response.ok) {
    throw new DataError(
      "network",
      path,
      `data/${path} answered with error ${response.status}.`
    )
  }
  const text = await response.text()
  // Some servers answer a missing file with the page itself.
  if (text.trimStart().startsWith("<")) {
    throw missing(path)
  }
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new DataError("broken", path, `data/${path} is not valid JSON.`)
  }
  if (!check(value)) {
    throw new DataError(
      "broken",
      path,
      `data/${path} does not match docs/WEB_DATA.md.`
    )
  }
  return value as T
}

const kept = new Map<string, Promise<unknown>>()

/** Each file is read once. A failed read is forgotten, so "Try again" really tries again. */
export function once<T>(path: string, check: Check): Promise<T> {
  const found = kept.get(path)
  if (found) return found as Promise<T>
  const promise = read<T>(path, check)
  kept.set(path, promise)
  promise.catch(() => kept.delete(path))
  return promise
}

/** What useData has already shown. A part that opens again is drawn at once, with no loader. */
export const settled = new Map<string, unknown>()

export function forgetAll() {
  kept.clear()
  early.clear()
  settled.clear()
}

export const load = {
  index: () => once<Index>("index.json", has("periods", "default")),
  drills: () =>
    once<Drill[]>("drills.json", listOf(has("id", "title", "passed"))),
  classroom: () =>
    once<Classroom>(
      "classroom.json",
      has("pupils_per_class", "examples", "trap")
    ),
  tuning: () => once<Tuning>("tuning.json", isTuning),
  peeking: () => once<Peeking>("peeking.json", isPeeking),
  yourTrade: () => once<YourTrade>("your_trade.json", isYourTrade),
  receipt: () => once<Receipt>("receipt.json", isReceipt),
  teams: () => once<Teams>("teams.json", isTeams),
  summary: (p: Period) =>
    once<Summary>(
      `${p}/summary.json`,
      has("start", "end", "total_return", "trades", "cost_check", "claims")
    ),
  equity: (p: Period) =>
    once<Equity>(
      `${p}/equity.json`,
      has("dates", "system", "hold_all", "drawdown")
    ),
  envelope: (p: Period) =>
    once<Envelope>(`${p}/envelope.json`, has("fans", "misreadings", "system")),
  months: (p: Period) =>
    once<Month[]>(`${p}/months.json`, listOf(has("month", "return", "hit"))),
  factors: (p: Period) =>
    once<Factor[]>(
      `${p}/factors.json`,
      listOf(has("factor", "name", "verdict"))
    ),
  lineup: (p: Period) => once<Lineup[]>(`${p}/lineup.json`, listOf(isLineup)),
  dollar: (p: Period) =>
    once<Dollar>(
      `${p}/dollar.json`,
      has("share", "random_share", "by_count", "all_jump_loss")
    ),
  crashes: (p: Period) =>
    once<Crashes>(`${p}/crashes.json`, (v) => {
      if (!labelled(v)) return false
      const c = v as Crashes
      return (
        Number.isFinite(c.threshold) &&
        Number.isFinite(c.franc_jump) &&
        listOf(isCrash)(c.events)
      )
    }),
  limits: (p: Period) =>
    once<Limits>(`${p}/limits.json`, (v) => {
      if (!labelled(v)) return false
      const { rows, dollar_runs } = v as Limits
      return (
        listOf(isLimit)(rows) &&
        (dollar_runs === undefined || listOf(isDollarRun)(dollar_runs))
      )
    }),
  fireDrill: (p: Period) =>
    once<FireDrill>(`${p}/fire_drill.json`, isFireDrill),
  rulesOff: (p: Period) => once<RulesOff>(`${p}/rules_off.json`, isRulesOff),
  noticing: (p: Period) => once<Noticing>(`${p}/noticing.json`, isNoticing),
  choosing: (p: Period) => once<Choosing>(`${p}/choosing.json`, isChoosing),
  knownFactors: (p: Period) =>
    once<KnownFactors>(`${p}/known_factors.json`, isKnownFactors),
  worseFills: (p: Period) =>
    once<WorseFills>(`${p}/worse_fills.json`, isWorseFills),
  realOrder: (p: Period) =>
    once<RealOrder>(`${p}/real_order.json`, isRealOrder),
  sameMoney: (p: Period) =>
    once<SameMoney>(`${p}/same_money.json`, isSameMoney),
  refused: (p: Period) => once<Refused>(`${p}/refused.json`, isRefused),
  late: (p: Period) =>
    once<Late>(
      `${p}/late.json`,
      (v) => labelled(v) && listOf(isDelay)((v as Late).steps)
    ),
  money: (p: Period) =>
    once<Money>(
      `${p}/money.json`,
      has("answer", "bridge", "factors", "system", "rules", "storms")
    ),
  backers: (p: Period) =>
    once<Backers>(
      `${p}/backers.json`,
      (v) =>
        has("label", "trades", "enter_votes", "rows")(v) &&
        listOf(has("factor", "had_view", "backed", "needed", "with_one_other"))(
          (v as Backers).rows
        )
    ),
  leavingOut: (p: Period) =>
    once<LeavingOut>(`${p}/leaving_out.json`, isLeavingOut),
  waiting: (p: Period) => once<Waiting>(`${p}/waiting.json`, isWaiting),
  calls: (p: Period) => once<CallPool>(`${p}/calls.json`, isCallPool),
  trades: (p: Period) => once<Trade[]>(`${p}/trades.json`, listOf(isTrade)),
  entries: (p: Period) => once<Entries>(`${p}/entries.json`, isEntries),
  days: (p: Period) => once<Days>(`${p}/days.json`, has("dates", "featured")),
  stories: (p: Period) =>
    once<Story[]>(
      `${p}/stories.json`,
      listOf(has("id", "title", "steps", "bill", "lesson", "dates", "prices"))
    ),
  year: (p: Period, year: string) =>
    once<Year>(`${p}/days/${year}.json`, isObject),
}
