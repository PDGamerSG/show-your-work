import { CURRENCY_NAMES } from "@/lib/day"
import { count, date, percent, plural } from "@/lib/format"
import { ORDER, type LimitName, type RealMove, type ShockFile } from "./data"
import type { Step } from "./sums"

export const nameOf = (currency: string) =>
  currency === "USD" ? "The dollar" : (CURRENCY_NAMES[currency] ?? currency)

const inText = (currency: string) =>
  `the ${(CURRENCY_NAMES[currency] ?? currency).replace(/^(Euro|Japanese |British |Swiss |Swedish |Norwegian )/, (word) => (word === "Euro" ? "euro" : ""))}`

/** "the euro, the yen and the pound" */
export function listed(currencies: string[]): string {
  const names = currencies.map(inText)
  if (names.length < 2) return names.join("")
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`
}

/** 0.06 -> "6%", 0.015 -> "1.5%" */
export const plainPercent = (x: number) => percent(x, 1).replace(".0%", "%")

export function moveTitle(shock: RealMove): string {
  const span = shock.fixings === 1 ? "one fixing" : `${shock.fixings} fixings`
  return `${nameOf(shock.currency)}, ${span}, ${date(shock.start)} to ${date(shock.end)}`
}

/** "3 of 7,164 days since 1999", and never "it cannot happen". */
export function howOften(days: number, history: ShockFile["history"]): string {
  const since = `${count(history.days)} days since ${history.start.slice(0, 4)}`
  return days ? `${count(days)} of ${since}` : `None of ${since}`
}

export const LIMIT_NAMES: Record<LimitName, string> = {
  daily: "Loss in a day",
  monthly: "Loss in a month",
  halve: "Fall from the high",
  flat: "Fall from the high",
  retire: "Fall from the high",
}

export function limitEffect(name: LimitName, file: ShockFile): string {
  return {
    daily: "No new positions at the next fixing",
    monthly: "No new positions until next month",
    halve: "Cut every position to half",
    flat: `Close everything, wait ${file.flat_days} fixings`,
    retire: "Close everything, stop for good",
  }[name]
}

/** What the frozen rules order at this fixing. Every order fills at the next one. */
export function ordersOf(step: Step, file: ShockFile): string[] {
  const { reached, order, past, value } = step
  const pick = (test: (j: number) => boolean) =>
    file.currencies.filter((_, j) => test(j))
  const stopped = pick((j) => past[j])
  const halved = pick((j) => order[j] === ORDER.halve)
  const open = value.some(Boolean)
  const said: string[] = []
  if (step.ended) {
    const all = open ? "Close every position. " : ""
    said.push(
      reached.retire
        ? `${all}Stop trading for good.`
        : reached.flat && open
          ? `${all}Stay out for ${file.flat_days} fixings.`
          : `${all}Stay out until the ${file.flat_days} fixings are over.`
    )
  } else {
    if (stopped.length)
      said.push(
        `Close ${listed(stopped)}. ${stopped.length === 1 ? "It" : "Each"} may not open again for ${file.cooloff_days} fixings.`
      )
    if (halved.length) said.push(`Cut ${listed(halved)} to half size.`)
    else if (reached.halve) said.push("Open new positions at half size only.")
    if (reached.monthly && !step.monthOver)
      said.push("Open nothing new until next month.")
    else if (reached.daily) said.push("Open nothing new at the next fixing.")
    else if (reached.monthly)
      said.push("The month ends here, so its limit blocks nothing.")
  }
  if (!said.length)
    said.push(
      open
        ? "Keep every position. No stop and no loss limit is reached."
        : "Nothing is open, so there is nothing to close."
    )
  return said
}

export function pastText(step: Step): string {
  const open = step.value.filter(Boolean).length
  const past = step.past.filter(Boolean).length
  if (!open) return "No open positions"
  return past
    ? `${past} of ${plural(open, "position")} past ${past === 1 ? "its stop" : "their stops"}`
    : `None of ${plural(open, "position")} past its stop`
}
