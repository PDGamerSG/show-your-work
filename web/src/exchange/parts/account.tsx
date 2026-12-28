import { useState } from "react"
import { formatPrice, formatTime } from "@/exchange/lib/format"
import {
  baseOf,
  MICRO,
  showLots,
  showTicks,
  worth,
  type Market,
} from "@/exchange/lib/market"
import { currentAccount, startAgain } from "@/exchange/lib/session"
import { useSession } from "@/exchange/lib/use-session"
import { Panel } from "./panel"
import { Tabs } from "./tabs"

type Tab = "orders" | "trades" | "balances"
const SHOWN = 100
const dollars = (micro: number) => formatPrice(micro / MICRO, 2)

/** The visitor's side of the fake exchange. Other markets are listed, but only this one has prices. */
export function Account({ className }: { className?: string }) {
  const session = useSession()
  const [tab, setTab] = useState<Tab>("orders")
  const account = currentAccount()
  const { orders, fills } = account
  return (
    <Panel
      className={className}
      header={
        <Tabs
          className="w-full max-w-md"
          label="Your fake account"
          options={[
            { value: "orders", label: `Open orders (${orders.length})` },
            { value: "trades", label: "Your trades" },
            { value: "balances", label: "Balances" },
          ]}
          value={tab}
          onChange={setTab}
        />
      }
    >
      <div className="min-h-0 flex-1 thin-scrollbar overflow-auto px-3 pb-2 text-xs">
        {tab === "orders" &&
          (orders.length === 0 ? (
            <Empty>No orders are waiting.</Empty>
          ) : (
            <Rows head={["Market", "Side", "Price", "Left", ""]}>
              {orders.toReversed().map((o) => (
                <tr key={o.id} className="border-t border-border/70">
                  <Cell>{baseOf(o.symbol)}</Cell>
                  <SideCell side={o.side} />
                  <Cell>
                    {here(session.market, o.symbol, (m) =>
                      formatPrice(showTicks(m, o.price))
                    )}
                  </Cell>
                  <Cell>
                    {here(
                      session.market,
                      o.symbol,
                      (m) => `${showLots(m, o.left)} of ${showLots(m, o.size)}`
                    )}
                  </Cell>
                  <Cell>
                    <button
                      type="button"
                      aria-label={`Cancel the ${o.side} order for ${baseOf(o.symbol)}`}
                      onClick={() => session.cancel(o.id)}
                      className="min-h-7 rounded border border-border px-2 hover:bg-foreground/5"
                    >
                      Cancel
                    </button>
                  </Cell>
                </tr>
              ))}
            </Rows>
          ))}
        {tab === "trades" &&
          (fills.length === 0 ? (
            <Empty>You have not traded yet.</Empty>
          ) : (
            <Rows head={["Time", "Market", "Side", "Worth", "Fee"]}>
              {fills
                .slice(-SHOWN)
                .toReversed()
                .map((f) => (
                  <tr key={f.id} className="border-t border-border/70">
                    <Cell>{formatTime(f.at)}</Cell>
                    <Cell>
                      {here(
                        session.market,
                        f.symbol,
                        (m) =>
                          `${showLots(m, f.size)} at ${formatPrice(showTicks(m, f.price))}`,
                        baseOf(f.symbol)
                      )}
                    </Cell>
                    <SideCell side={f.side} />
                    <Cell>{dollars(f.value)}</Cell>
                    <Cell>{formatPrice(f.fee / MICRO, 4)}</Cell>
                  </tr>
                ))}
            </Rows>
          ))}
        {tab === "balances" && <Balances />}
      </div>
    </Panel>
  )
}

function Balances() {
  const { market, real, symbol } = useSession()
  const account = currentAccount()
  const waiting = (test: (o: (typeof account.orders)[number]) => boolean) =>
    account.orders.reduce((n, o) => n + (test(o) ? o.held : 0), 0)
  const heldCash = waiting((o) => o.side === "buy")
  const coins =
    (account.coins[symbol] ?? 0) +
    waiting((o) => o.side === "sell" && o.symbol === symbol)
  const bid = real?.levels("bids", 1)[0]?.[0]
  const value = market && bid ? Math.floor(worth(market, bid, coins)) : 0
  const others = Object.entries(account.coins).filter(
    ([s, lots]) =>
      s !== symbol && (lots > 0 || account.orders.some((o) => o.symbol === s))
  )
  const rows: [string, string][] = [
    ["Fake dollars, free", dollars(account.cash)],
    ["Fake dollars, set aside for orders", dollars(heldCash)],
  ]
  if (market)
    rows.push([
      `Fake ${market.base}`,
      `${showLots(market, coins)}, worth ${dollars(value)} at the best buy price`,
    ])
  const total = account.cash + heldCash + value
  const change = total - account.deposited
  return (
    <div className="max-w-xl py-1">
      <dl>
        {rows.map(([name, text]) => (
          <div
            key={name}
            className="flex justify-between gap-6 border-b border-border/70 py-2"
          >
            <dt className="text-muted-foreground">{name}</dt>
            <dd className="text-right tabular-nums">{text}</dd>
          </div>
        ))}
      </dl>
      {others.length > 0 ? (
        <p className="py-2 text-muted-foreground">
          You also hold {others.map(([s]) => baseOf(s)).join(", ")}. Open those
          markets to see what they are worth.
        </p>
      ) : (
        <p className="flex justify-between gap-6 py-2 text-sm font-semibold">
          <span>Everything, against what you put in</span>
          <span
            className={`tabular-nums ${change < 0 ? "text-down" : change > 0 ? "text-up" : ""}`}
          >
            {change < 0 ? "−" : "+"}
            {dollars(Math.abs(change))}
          </span>
        </p>
      )}
      <StartAgain />
    </div>
  )
}

function StartAgain() {
  const [sure, setSure] = useState(false)
  return (
    <button
      type="button"
      onClick={() => {
        if (sure) startAgain()
        setSure(!sure)
      }}
      onBlur={() => setSure(false)}
      className="mt-2 min-h-9 rounded-lg border border-border px-3 hover:bg-foreground/5 sm:hidden"
    >
      {sure ? "Press again to clear everything" : "Start again"}
    </button>
  )
}

/** Sizes and prices of a market are only known while it is open. */
const here = (
  market: Market | null,
  symbol: string,
  show: (m: Market) => string,
  other = "open it to see"
) => (market?.symbol === symbol ? show(market) : other)

const Empty = ({ children }: { children: string }) => (
  <p className="py-8 text-center text-sm text-muted-foreground">{children}</p>
)

const Rows = ({
  head,
  children,
}: {
  head: string[]
  children: React.ReactNode
}) => (
  <table className="w-full">
    <thead>
      <tr className="text-left text-muted-foreground">
        {head.map((name, i) => (
          <th
            key={i}
            scope="col"
            className="py-2 pr-3 font-normal last:pr-0 last:text-right"
          >
            {name || <span className="sr-only">Cancel</span>}
          </th>
        ))}
      </tr>
    </thead>
    <tbody>{children}</tbody>
  </table>
)

const Cell = ({ children }: { children: React.ReactNode }) => (
  <td className="py-1.5 pr-3 tabular-nums last:pr-0 last:text-right">
    {children}
  </td>
)

const SideCell = ({ side }: { side: "buy" | "sell" }) => (
  <td className={`py-1.5 pr-3 ${side === "buy" ? "text-up" : "text-down"}`}>
    {side === "buy" ? "Buy" : "Sell"}
  </td>
)
