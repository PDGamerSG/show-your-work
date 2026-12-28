import { FACTORS } from "./day"
import type { Entries, Trade } from "./types"

const quote = (text: string) => '"' + text.replaceAll('"', '""') + '"'

export function tradesCsv(trades: Trade[], entries: Entries) {
  const header = [
    "currency,side,opened_yyyy_mm_dd,closed_yyyy_mm_dd,net_profit_usd",
    "return_fraction_of_balance,planned_loss_fraction_of_balance,calendar_days,exit_reason",
    "decided_yyyy_mm_dd",
    ...FACTORS.map((factor) => factor.id + "_vote"),
    "net_votes,entry_reason",
  ].join(",")
  const rows = trades.map((t) => {
    const entry = entries.by_trade[`${t.opened}-${t.currency}`]
    if (!entry || !entry.sentence.startsWith(t.side + " ")) {
      throw new Error(`No matching decision for ${t.currency} on ${t.opened}.`)
    }
    return [
      t.currency,
      t.side,
      t.opened,
      t.closed,
      t.net_pnl,
      t.return_on_equity,
      t.planned_loss,
      t.days,
      quote(t.exit_reason),
      entry.decided,
      ...entry.votes,
      entry.net_votes,
      quote(entry.sentence),
    ].join(",")
  })
  return [header, ...rows, ""].join("\r\n")
}
