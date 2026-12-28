import type { Trade } from "./types"

export function tradesCsv(trades: Trade[]) {
  const header =
    "currency,side,opened_yyyy_mm_dd,closed_yyyy_mm_dd,net_profit_usd,return_fraction_of_balance,planned_loss_fraction_of_balance,calendar_days,exit_reason"
  const rows = trades.map((t) =>
    [
      t.currency,
      t.side,
      t.opened,
      t.closed,
      t.net_pnl,
      t.return_on_equity,
      t.planned_loss,
      t.days,
      '"' + t.exit_reason.replaceAll('"', '""') + '"',
    ].join(",")
  )
  return [header, ...rows, ""].join("\r\n")
}
