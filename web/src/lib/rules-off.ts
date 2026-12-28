import { percent, plural, signedPercent } from "./format"
import type { RiskRule, RuleOff, RulesOff } from "./types"

/** What each rule does, in the order of the table. */
export const RULE_NAMES: Record<RiskRule, string> = {
  planned: "A trade plans to lose at most 0.5%",
  jump: "A sudden jump costs at most 2%",
  position: "One position is at most 30%",
  exposure: "Limits on all positions together",
  stop: "The stop",
  cooling: "Ten days of waiting after a stop",
  daily: "No new trades after losing 1.5% in a day",
  monthly: "No new trades after losing 4% in a month",
  half: "Half size after a 6% fall",
  pause: "Close everything after a 12% fall",
  retire: "Stop for good after a 20% fall",
}

export const tested = (d: RulesOff) => d.rows.filter((row) => !row.same)
export const untested = (d: RulesOff) => d.rows.filter((row) => row.same)

export const rulesOffTitle = (d: RulesOff) =>
  `${tested(d).length} of our ${d.rows.length} risk rules changed something`

const row = (d: RulesOff, rule: RiskRule) =>
  d.rows.find((r) => r.rule === rule)

const fall = (x: number) => percent(Math.abs(x))

/** What the stop cost and what it bought. The two do not have to point the same way. */
export function stopSentences(d: RulesOff): string {
  const off = row(d, "stop")
  if (!off || off.same) return "The stop never acted in these years."
  const price =
    off.total_return > d.ours.total_return
      ? "The stop cost us money"
      : "The stop made us money"
  const worst =
    off.worst_trade < d.ours.worst_trade
      ? "It did keep the worst trade smaller"
      : "It did not make the worst trade smaller"
  return `${price}: the total return is ${signedPercent(off.total_return)} without it and ${signedPercent(d.ours.total_return)} with it. ${worst}: ${percent(Math.abs(off.worst_trade), 2)} of the balance without it, ${percent(Math.abs(d.ours.worst_trade), 2)} with it.`
}

/** The rule that the largest fall needed most. */
export function mostNeeded(d: RulesOff): string {
  const worst = d.rows.reduce((a, b) =>
    b.largest_fall < a.largest_fall ? b : a
  )
  return worst.largest_fall < d.ours.largest_fall
    ? `The rule that did most against a large fall is "${RULE_NAMES[worst.rule]}". Without it, the largest fall grows from ${fall(d.ours.largest_fall)} to ${fall(worst.largest_fall)}.`
    : "No rule made the largest fall smaller in these years."
}

export const actedText = (r: RuleOff) =>
  r.acted ? `Acted ${plural(r.acted, "time")}` : "Never changed an order"

export function untestedSentence(d: RulesOff): string {
  const quiet = untested(d).length
  return quiet
    ? `${plural(quiet, "rule")} changed nothing in these years, so these years cannot show that ${quiet === 1 ? "it works" : "they work"}.`
    : "Every rule changed something in these years."
}
