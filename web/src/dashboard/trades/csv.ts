import { FACTORS } from "@/lib/day"
import type { Trade } from "./data"

/** Text is always quoted. A spreadsheet runs a cell that starts with one of these as a formula. */
export function text(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return `"${safe.replaceAll('"', '""')}"`
}

const COLUMNS: [name: string, read: (t: Trade) => string | number][] = [
  ["number", (t) => t.id],
  ["currency", (t) => text(t.currency)],
  ["side", (t) => text(t.side > 0 ? "BUY" : "SELL")],
  ["decided_yyyy_mm_dd", (t) => t.decided],
  ["opened_yyyy_mm_dd", (t) => t.opened],
  ["closed_yyyy_mm_dd", (t) => t.closed],
  ["calendar_days", (t) => t.days],
  ["entry_price_usd", (t) => t.entry],
  ["exit_price_usd", (t) => t.exit],
  ["stop_price_usd", (t) => t.stop],
  ["units_at_opening", (t) => t.units],
  ["balance_before_opening_usd", (t) => t.balance],
  ["size_fraction_of_balance", (t) => t.size],
  ["planned_loss_usd", (t) => t.planned],
  ["price_gain_usd", (t) => t.price],
  ["interest_after_holding_charge_usd", (t) => t.interest],
  ["costs_usd", (t) => t.costs],
  ["net_usd", (t) => t.net],
  ["net_fraction_of_balance", (t) => t.share],
  ["net_in_planned_losses", (t) => t.multiple],
  ["best_daily_price_in_planned_losses", (t) => t.best],
  ["worst_daily_price_in_planned_losses", (t) => t.worst],
  ["exit_reason", (t) => text(t.exitReason)],
  ["halved_yyyy_mm_dd", (t) => t.halved ?? ""],
  ["opened_at_half_size", (t) => (t.halfSize ? "yes" : "no")],
  ...FACTORS.map(({ id }, i): [string, (t: Trade) => number] => [
    `${id}_vote`,
    (t) => t.votes[i],
  ]),
  ["reason", (t) => text(t.reason)],
]

export const toCsv = (trades: Trade[]) =>
  [
    COLUMNS.map(([name]) => name).join(","),
    ...trades.map((t) => COLUMNS.map(([, read]) => read(t)).join(",")),
    "",
  ].join("\r\n")

export function download(name: string, content: string) {
  const url = URL.createObjectURL(
    new Blob([content], { type: "text/csv;charset=utf-8" })
  )
  const link = document.createElement("a")
  link.href = url
  link.download = name
  link.click()
  // Some browsers read the file only after the click has ended.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
