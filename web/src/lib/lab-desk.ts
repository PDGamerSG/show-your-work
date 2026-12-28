import { has, isObject, listOf, once, type Check } from "./data"
import { CURRENCY_NAMES } from "./day"
import { count, date, money, percent, plural } from "./format"

/** One order, as the system hands it to the desk. The same fields as in src/lab/desk.py. */
export interface Ticket {
  id: string
  kind: "open" | "close"
  currency: string
  side: string
  units: number
  price: number | null
  decided: string
}

/** What the desk knows by itself when an order arrives. */
export interface DeskState {
  today: string
  last: string
  balance: number
  before: number
  stopped: boolean
  sent: string[]
  prices: Record<string, number>
  record: Record<string, number>
  account: Record<string, number>
}

export interface Limits {
  cap: number
  daily_loss: number
  jumps: Record<string, number>
  most_orders: number
}

/** What Python answered. The checks below must say the same. */
export interface Want {
  verdicts: string
  stopped_by: string | null
  reason: string | null
  alarm: boolean
}

export interface Planted {
  ticket: Partial<Ticket>
  desk: Partial<DeskState>
  want: Want
}

export interface ExampleOrder {
  name: string
  order: "open" | "close" | "resize"
  ticket: Ticket
  desk: DeskState
  want: Want & { reasons: string[] }
  faults: Record<string, Planted>
}

interface CheckCount {
  check: string
  count: number
}

export interface Fault {
  id: string
  name: string
  what: string
  /** Built to break one check, so the desk cannot miss it. */
  made_for_a_check: boolean
  planted: number
  stopped: number
  missed: number
  by: CheckCount[]
  next_fixing: { lost: number; worst: number; worst_share: number } | null
  got_out: { most: number; worst_cost: number } | null
}

export interface RealOrders {
  orders: number
  opened: number
  closed: number
  halved: number
  stopped: number
  by: CheckCount[]
  alarms: string[]
  largest_value: number
  largest_move: { currency: string; date: string; move: number; limit: number }
  most_in_a_day: number
}

export interface DeskFile {
  label: string
  seed: number
  limits: Limits
  checks: { id: string; name: string }[]
  real: { development: RealOrders; final: RealOrders }
  faults: Fault[]
  exits: { id: string; planted: number; sent: number }[]
  orders: ExampleOrder[]
  edges: { name: string; ticket: Ticket; desk: DeskState; want: Want }[]
}

/** "let" means: this would stop a new position, but it does not hold back a close. */
export type Verdict = "pass" | "stop" | "let"
export interface Step {
  id: string
  verdict: Verdict
  reason: string
}
export interface Answer {
  steps: Step[]
  stoppedBy: string | null
  alarm: boolean
}

type Said = [Verdict, string]
type DeskCheck = (t: Ticket, d: DeskState, limits: Limits) => Said

/** Both books are kept to two digits. */
const SAME = 0.01

const usable = (x: number | null | undefined): x is number =>
  typeof x === "number" && Number.isFinite(x) && x > 0
const units = (x: number) => count(Math.floor(Math.abs(x) + 0.5))
const sideUnits = (x: number) => `${units(x)} units${x < 0 ? " short" : ""}`
const share = (x: number) =>
  `${(Math.floor(x * 1000 + 0.5) / 10).toLocaleString("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`
const signed = (t: Ticket) => (t.side === "BUY" ? t.units : -t.units)

const hold = (t: Ticket, why: string): Said =>
  t.kind === "close"
    ? ["let", `${why} Closing is still allowed.`]
    : ["stop", `${why} No new position may open.`]

const CHECKS: Record<string, DeskCheck> = {
  switch: (t, d) =>
    d.stopped ? hold(t, "The stop switch is on.") : ["pass", "It is off."],
  day: (t, d) =>
    t.decided === d.last
      ? ["pass", `It was decided at the last fixing, on ${date(d.last)}.`]
      : [
          "stop",
          `It was decided on ${date(t.decided)}. Only a decision from the last fixing, on ${date(d.last)}, may go out.`,
        ],
  numbers: (t) =>
    ["BUY", "SELL"].includes(t.side) && usable(t.units)
      ? ["pass", "The side and the units make sense."]
      : [
          "stop",
          "The side must be BUY or SELL, and the units a number above zero.",
        ],
  price: (t) =>
    usable(t.price)
      ? ["pass", "There is a price above zero."]
      : ["stop", "There is no usable price."],
  move: (t, d, limits) => {
    const last = d.prices[t.currency]
    if (!usable(last))
      return hold(t, "There is no earlier price to compare with.")
    const price = t.price as number
    const most = limits.jumps[t.currency]
    // The same number for a rise and for the fall that undoes it.
    const move = Math.max(price / last, last / price) - 1
    const text = `The price is ${share(move)} away from the last fixing. The most is ${share(most)}.`
    return move <= most ? ["pass", text] : hold(t, text)
  },
  repeat: (t, d) =>
    d.sent.includes(t.id)
      ? ["stop", "An order with this number already went out today."]
      : ["pass", "This order number is new."],
  cap: (t, d, limits) => {
    if (t.kind === "close") return ["pass", "This limit is for new positions."]
    const held = (d.record[t.currency] ?? 0) + signed(t)
    const part = (Math.abs(held) * (t.price as number)) / d.balance
    return [
      part <= limits.cap ? "pass" : "stop",
      `The position would be ${share(part)} of the balance. The most is ${share(limits.cap)}.`,
    ]
  },
  held: (t, d) => {
    if (t.kind !== "close")
      return [
        "pass",
        "This order opens a position, so there is nothing to compare.",
      ]
    const held = d.record[t.currency] ?? 0
    if (held === 0)
      return ["stop", `We hold no ${t.currency}, so there is nothing to close.`]
    const side = held > 0 ? "SELL" : "BUY"
    if (t.side !== side)
      return [
        "stop",
        `This position is closed with a ${side}, not with a ${t.side}.`,
      ]
    if (t.units > Math.abs(held) + SAME)
      return [
        "stop",
        `The order is for ${units(t.units)} units. We hold only ${units(held)}.`,
      ]
    return ["pass", "It closes no more than we hold."]
  },
  count: (t, d, limits) =>
    d.sent.length < limits.most_orders
      ? [
          "pass",
          `This is order ${d.sent.length + 1} today. The most is ${limits.most_orders}.`,
        ]
      : hold(
          t,
          `${d.sent.length} orders already went out today. That is the most.`
        ),
  loss: (t, d, limits) => {
    const most = share(limits.daily_loss)
    if (d.balance > d.before * (1 - limits.daily_loss))
      return ["pass", `The account did not lose ${most} at the last fixing.`]
    return hold(
      t,
      `The account lost ${share(1 - d.balance / d.before)} at the last fixing. The limit is ${most}.`
    )
  },
  account: (t, d) => {
    const apart = Object.keys(CURRENCY_NAMES).find(
      (code) => Math.abs((d.record[code] ?? 0) - (d.account[code] ?? 0)) > SAME
    )
    if (!apart) return ["pass", "The account and our record agree."]
    const why = `For ${apart}, the account shows ${sideUnits(d.account[apart] ?? 0)} and our record shows ${sideUnits(d.record[apart] ?? 0)}.`
    const there = d.account[t.currency] ?? 0
    // A close may never sell or buy back more than is really there.
    if (
      t.kind === "close" &&
      (there * signed(t) >= 0 || t.units > Math.abs(there) + SAME)
    )
      return [
        "stop",
        `${why} This order would close more than the account holds.`,
      ]
    return hold(t, why)
  },
}

/** Anything but a pass in these two turns the stop switch on. */
const ALARMS = ["loss", "account"]

/** Run the checks in order. The first one that fails decides. Nothing is sent anywhere. */
export function ask(ticket: Ticket, desk: DeskState, limits: Limits): Answer {
  const steps: Step[] = []
  let alarm = false
  for (const [id, check] of Object.entries(CHECKS)) {
    const [verdict, reason] = check(ticket, desk, limits)
    steps.push({ id, verdict, reason })
    alarm ||= ALARMS.includes(id) && verdict !== "pass"
    if (verdict === "stop") return { steps, stoppedBy: id, alarm }
  }
  return { steps, stoppedBy: null, alarm }
}

/** The real order, or the same one with a fault in it. */
export function withFault(order: ExampleOrder, fault: string | null) {
  const planted = fault ? order.faults[fault] : undefined
  return {
    ticket: { ...order.ticket, ...planted?.ticket },
    desk: { ...order.desk, ...planted?.desk },
    changed: Object.keys(planted?.ticket ?? {}),
  }
}

const isNumbers: Check = (v) =>
  isObject(v) && Object.values(v as object).every(Number.isFinite)

const isTicket: Check = (v) => {
  if (!isObject(v)) return false
  const t = v as Ticket
  return (
    typeof t.id === "string" &&
    ["open", "close"].includes(t.kind) &&
    Object.hasOwn(CURRENCY_NAMES, t.currency) &&
    typeof t.side === "string" &&
    Number.isFinite(t.units) &&
    (t.price === null || Number.isFinite(t.price)) &&
    typeof t.decided === "string"
  )
}

const isState: Check = (v) => {
  if (!isObject(v)) return false
  const d = v as DeskState
  return (
    typeof d.today === "string" &&
    typeof d.last === "string" &&
    [d.balance, d.before].every(Number.isFinite) &&
    typeof d.stopped === "boolean" &&
    Array.isArray(d.sent) &&
    [d.prices, d.record, d.account].every(isNumbers)
  )
}

const isWant = has("verdicts", "stopped_by", "reason", "alarm")

const isOrder: Check = (v) => {
  if (!has("name", "order", "ticket", "desk", "want", "faults")(v)) return false
  const o = v as ExampleOrder
  return (
    isTicket(o.ticket) &&
    isState(o.desk) &&
    isWant(o.want) &&
    isObject(o.faults) &&
    Object.values(o.faults).every(
      (f) => has("ticket", "desk", "want")(f) && isWant(f.want)
    )
  )
}

const isFault: Check = (v) => {
  if (
    !has(
      "id",
      "name",
      "what",
      "made_for_a_check",
      "by",
      "next_fixing",
      "got_out"
    )(v)
  )
    return false
  const f = v as Fault
  return (
    f.stopped + f.missed === f.planted &&
    listOf(has("check", "count"))(f.by) &&
    f.by.reduce((n, row) => n + row.count, 0) === f.stopped
  )
}

const isReal: Check = (v) =>
  has("orders", "stopped", "by", "alarms", "largest_value")(v) &&
  has("currency", "date", "move", "limit")((v as RealOrders).largest_move)

/** The page needs its own copy of every check that the file names, in the same order. */
const isDesk: Check = (v) => {
  if (!has("label", "limits", "checks", "real", "faults", "orders")(v))
    return false
  const { limits, checks, real, faults, orders, exits } = v as DeskFile
  return (
    isObject(limits) &&
    [limits.cap, limits.daily_loss, limits.most_orders].every(
      Number.isFinite
    ) &&
    isNumbers(limits.jumps) &&
    listOf(has("id", "name"))(checks) &&
    checks.map((c) => c.id).join() === Object.keys(CHECKS).join() &&
    isReal(real.development) &&
    isReal(real.final) &&
    listOf(isFault)(faults) &&
    listOf(isOrder)(orders) &&
    orders.length > 0 &&
    listOf(has("id", "planted", "sent"))(exits)
  )
}

export const loadDesk = () => once<DeskFile>("lab/desk.json", isDesk)

export function deskTitle(d: DeskFile): string {
  const always = d.faults.filter((f) => f.missed === 0).length
  return `The desk stopped ${always} of ${d.faults.length} kinds of fault every time`
}

const inWords = (names: string[]) =>
  names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`

const lower = (name: string) => name[0].toLowerCase() + name.slice(1)

const checkName = (d: DeskFile, id: string | null) =>
  lower(d.checks.find((c) => c.id === id)?.name ?? "a check")

/** What happened to the orders that the system really made. */
export function realSentences(d: DeskFile): string[] {
  const both = [d.real.development, d.real.final]
  const sum = (key: "orders" | "stopped") =>
    both.reduce((n, period) => n + period[key], 0)
  const stopped = sum("stopped")
  const near = both
    .map((period) => period.largest_move)
    .reduce((a, b) => (a.move / a.limit > b.move / b.limit ? a : b))
  const alarms = both.flatMap((period) => period.alarms)
  const by = both.flatMap((period) => period.by)
  const reasons = d.checks.flatMap(({ id }) => {
    const n = by
      .filter((row) => row.check === id)
      .reduce((all, row) => all + row.count, 0)
    return n > 0 ? [`${checkName(d, id)} stopped ${count(n)}`] : []
  })
  return [
    `The published system made ${count(sum("orders"))} orders in the two periods. The desk stopped ${stopped === 0 ? "none of them" : `${count(stopped)}: ${inWords(reasons)}`}.`,
    `That is a weak test, because the system already keeps most of these limits by itself. The largest new position was ${percent(Math.max(...both.map((p) => p.largest_value)))} of the balance, and the cap is ${percent(d.limits.cap, 0)}. The price move that came nearest to its limit was ${percent(near.move)} in the ${CURRENCY_NAMES[near.currency]} on ${date(near.date)}, where the limit is ${percent(near.limit, 0)}. The busiest day had ${plural(Math.max(...both.map((p) => p.most_in_a_day)), "order")}. The limit is ${count(d.limits.most_orders)}.`,
    alarms.length === 0
      ? "The daily loss never turned the stop switch on."
      : `The daily loss turned the stop switch on for the day on ${inWords(alarms.map(date))}.${by.some((row) => ["switch", "loss"].includes(row.check)) ? "" : " Only closing orders were waiting then, and they went out."} We assume that a person turns the switch off before the next fixing.`,
  ]
}

/** What the visitor reads after the last check. */
export function resultSentences(
  d: DeskFile,
  answer: Answer,
  fault: string | null
): string[] {
  const last = answer.steps.at(-1)
  const alarm = answer.alarm
    ? ["The stop switch is now on, so no new position may open."]
    : []
  if (answer.stoppedBy)
    return [
      `Stopped at check ${answer.steps.length} of ${d.checks.length}, ${checkName(d, answer.stoppedBy)}.`,
      last?.reason ?? "",
      ...alarm,
    ]
  if (answer.steps.some((step) => step.verdict === "let"))
    return [
      "The order goes out, because it closes a position.",
      "This would stop a new position. It does not hold back a close.",
      ...alarm,
    ]
  if (fault)
    return [
      "The order goes out. The desk missed this fault.",
      "Every check passed, because each number looks normal by itself.",
    ]
  return [`All ${d.checks.length} checks passed. The order goes out.`]
}

/** Which checks stopped a fault, and how many got past. */
export function stoppedBy(d: DeskFile, fault: Fault): string {
  if (fault.stopped === 0) return "No check saw it."
  return `Stopped at ${inWords(
    fault.by.map((row) => {
      const place = d.checks.findIndex((c) => c.id === row.check) + 1
      const times = fault.by.length === 1 ? "" : ` (${count(row.count)})`
      return `check ${place}, ${checkName(d, row.check)}${times}`
    })
  )}.`
}

export function missedSentences(d: DeskFile): string[] {
  const missed = d.faults.filter((f) => f.missed > 0)
  const made = d.faults.filter((f) => f.made_for_a_check).length
  const easy = `${count(made)} of these faults are built to break one check, so the desk cannot miss them. They show that the check works, and not that the desk is safe.`
  if (missed.length === 0) return ["No planted fault got past the desk.", easy]
  const list = missed.map(
    (f) => `${lower(f.name)} (${count(f.missed)} of ${count(f.planted)})`
  )
  return [
    `These got past the desk: ${inWords(list)}.`,
    easy,
    "The desk sees only the order and the account. It does not know which side or size we wanted, so a wrong order with normal numbers looks right. A second look at the decision itself could find those.",
    ...(missed.some((f) => f.id === "upside_down")
      ? ["A price near one dollar looks almost the same upside down."]
      : []),
    ...(missed.some((f) => f.id === "tenfold")
      ? ["Ten times a very small order is still under the cap."]
      : []),
  ]
}

export function exitsSentence(d: DeskFile): string {
  const parts = d.exits.map((row) => {
    const name = d.faults.find((f) => f.id === row.id)?.name ?? row.id
    return `${lower(name)}: ${count(row.sent)} of ${count(row.planted)} went out`
  })
  return `We also planted three of these faults in closing orders. ${parts.map((p) => p[0].toUpperCase() + p.slice(1)).join(". ")}. Here a close was held back only when it asked for more units than the account held.`
}

export function loopSentence(d: DeskFile): string | null {
  const loop = d.faults.find((f) => f.got_out)
  if (!loop?.got_out) return null
  return `The runaway loop is stopped late: up to ${plural(loop.got_out.most, "order")} went out first, and the extra ones cost up to ${money(loop.got_out.worst_cost)} in fees.`
}

/** A fault does not always cost money, and hiding that would make the desk look better. */
export function luckSentence(d: DeskFile): string {
  const priced = d.faults.filter((f) => f.next_fixing)
  const lost = priced.reduce((n, f) => n + (f.next_fixing?.lost ?? 0), 0)
  const all = priced.reduce((n, f) => n + f.planted, 0)
  return `Of these ${count(all)} orders, ${count(lost)} would have lost money. The rest would have been lucky.`
}
