import { useState, type ReactNode } from "react"
import { Button, buttonVariants } from "@/components/ui/button"
import { formatPrice, formatTime } from "@/exchange/lib/format"
import { holdings, knownMarket, worthNow } from "@/exchange/lib/holdings"
import {
  baseOf,
  MICRO,
  showLots,
  showTicks,
  worth,
} from "@/exchange/lib/market"
import { pathTo } from "@/exchange/lib/modes"
import { currentAccount, startAgain } from "@/exchange/lib/session"
import { useSession } from "@/exchange/lib/use-session"
import { Link } from "./link"
import { Panel } from "./panel"
import { Tabs } from "./tabs"

type Tab = "orders" | "trades" | "balances"
const SHOWN = 100
const dollars = (micro: number) => formatPrice(micro / MICRO, 2)
const small = "min-h-9 px-3 text-sm lg:min-h-8"

/** The visitor's side of the fake exchange: what waits, what traded and what they have. */
export function Account({ className }: { className?: string }) {
  const [tab, setTab] = useState<Tab>("orders")
  useSession()
  const { orders, fills } = currentAccount()
  return (
    <Panel
      className={className}
      header={
        <Tabs
          className="w-full max-w-lg"
          label="Your fake account"
          options={[
            { value: "orders", label: `Open orders (${orders.length})` },
            { value: "trades", label: `Your trades (${fills.length})` },
            { value: "balances", label: "Balances" },
          ]}
          value={tab}
          onChange={setTab}
        />
      }
    >
      <div className="min-h-0 flex-1 thin-scrollbar overflow-auto px-3 pb-2 text-sm">
        {tab === "orders" ? (
          <Orders />
        ) : tab === "trades" ? (
          <YourTrades />
        ) : (
          <Balances />
        )}
      </div>
    </Panel>
  )
}

function Orders() {
  const session = useSession()
  const { orders } = currentAccount()
  if (orders.length === 0)
    return (
      <Empty>
        No orders are waiting. A Limit order waits here until its price comes.
      </Empty>
    )
  return (
    <>
      <Rows head={["Market", "Side", "Price", "Left", "Cancel"]}>
        {orders.toReversed().map((o) => {
          const market = knownMarket(o.symbol, session.market)
          return (
            <tr key={o.id} className="border-t border-border/70">
              <MarketCell symbol={o.symbol} open={session.symbol} />
              <SideCell side={o.side} />
              <Cell>
                {market ? formatPrice(showTicks(market, o.price)) : "—"}
              </Cell>
              <Cell>
                {market
                  ? `${showLots(market, o.left)} of ${showLots(market, o.size)}`
                  : "—"}
              </Cell>
              <Cell>
                <Button
                  variant="outline"
                  className={small}
                  aria-label={`Cancel the ${o.side} order for ${baseOf(o.symbol)}`}
                  onClick={() => session.cancel(o.id)}
                >
                  Cancel
                </Button>
              </Cell>
            </tr>
          )
        })}
      </Rows>
      {orders.length > 1 && (
        <Button
          variant="outline"
          className={`mt-2 ${small}`}
          onClick={() =>
            orders.map((o) => o.id).forEach((id) => session.cancel(id))
          }
        >
          Cancel all {orders.length}
        </Button>
      )}
      {orders.some((o) => o.symbol !== session.symbol) && (
        <p className="py-2 text-xs text-muted-foreground">
          An order trades only while its own market is open on your screen.
        </p>
      )}
    </>
  )
}

function YourTrades() {
  const session = useSession()
  const { fills } = currentAccount()
  if (fills.length === 0)
    return <Empty>You have not traded yet. Try a Market order for 100.</Empty>
  return (
    <Rows head={["Time", "Market", "Side", "Amount", "Price", "Worth", "Fee"]}>
      {fills
        .slice(-SHOWN)
        .toReversed()
        .map((f) => {
          const market = knownMarket(f.symbol, session.market)
          return (
            <tr key={f.id} className="border-t border-border/70">
              <Cell>{formatTime(f.at)}</Cell>
              <MarketCell symbol={f.symbol} open={session.symbol} />
              <SideCell side={f.side} />
              <Cell>{market ? showLots(market, f.size) : "—"}</Cell>
              <Cell>
                {market ? formatPrice(showTicks(market, f.price)) : "—"}
              </Cell>
              <Cell>${dollars(f.value)}</Cell>
              <Cell>${formatPrice(f.fee / MICRO, 2)}</Cell>
            </tr>
          )
        })}
    </Rows>
  )
}

function Balances() {
  const { market, real, symbol } = useSession()
  const account = currentAccount()
  const held = holdings(account)
  // A live market has no simulated price, so its coins are priced from the open book.
  const bid = real?.levels("bids", 1)[0]?.[0]
  const coins = account.coins[symbol] ?? 0
  if (market && bid && coins && !held.some((h) => h.market.symbol === symbol))
    held.push({
      market,
      lots: coins,
      value: Math.floor(worth(market, bid, coins)),
    })
  const { waiting, total, change } = worthNow(account, held)
  return (
    <>
      <Rows head={["What", "Amount", "Worth now", "Open"]}>
        <tr className="border-t border-border/70">
          <Cell>Dollars, free</Cell>
          <Cell>{dollars(account.cash)}</Cell>
          <Cell>${dollars(account.cash)}</Cell>
          <Cell> </Cell>
        </tr>
        {waiting > 0 && (
          <tr className="border-t border-border/70">
            <Cell>Dollars, set aside for orders</Cell>
            <Cell>{dollars(waiting)}</Cell>
            <Cell>${dollars(waiting)}</Cell>
            <Cell> </Cell>
          </tr>
        )}
        {held.map(({ market: m, lots, value }) => (
          <tr key={m.symbol} className="border-t border-border/70">
            <Cell>{m.base}</Cell>
            <Cell>{showLots(m, lots)}</Cell>
            <Cell>${dollars(value)}</Cell>
            <Cell>
              {m.symbol === symbol ? (
                <span className="text-muted-foreground">open now</span>
              ) : (
                <Link
                  href={pathTo(`/trade/${m.symbol}`)}
                  aria-label={`Trade ${m.base}`}
                  className={buttonVariants({
                    variant: "outline",
                    className: small,
                  })}
                >
                  Trade
                </Link>
              )}
            </Cell>
          </tr>
        ))}
      </Rows>
      <p className="flex flex-wrap justify-between gap-x-6 border-t border-border py-2.5 font-semibold">
        <span>
          Worth ${dollars(total)}, against ${dollars(account.deposited)} put in
        </span>
        <span
          className={`tabular-nums ${change < 0 ? "text-down" : change > 0 ? "text-up" : ""}`}
        >
          {change < 0 ? "−" : change > 0 ? "+" : ""}${dollars(Math.abs(change))}
        </span>
      </p>
      <StartAgain />
    </>
  )
}

function StartAgain() {
  const [sure, setSure] = useState(false)
  return (
    <Button
      variant="outline"
      className={small}
      onClick={() => {
        if (sure) startAgain()
        setSure(!sure)
      }}
      onBlur={() => setSure(false)}
    >
      {sure ? "Press again to clear everything" : "Start again with $10,000"}
    </Button>
  )
}

const Empty = ({ children }: { children: ReactNode }) => (
  <p className="mx-auto max-w-sm py-8 text-center text-muted-foreground">
    {children}
  </p>
)

const Rows = ({ head, children }: { head: string[]; children: ReactNode }) => (
  <table className="w-full">
    <thead>
      <tr className="text-left text-xs text-muted-foreground">
        {head.map((name) => (
          <th
            key={name}
            scope="col"
            className="py-2 pr-3 font-normal last:pr-0 last:text-right"
          >
            {name === "Cancel" || name === "Open" ? (
              <span className="sr-only">{name}</span>
            ) : (
              name
            )}
          </th>
        ))}
      </tr>
    </thead>
    <tbody>{children}</tbody>
  </table>
)

const Cell = ({ children }: { children: ReactNode }) => (
  <td className="py-1.5 pr-3 tabular-nums last:pr-0 last:text-right">
    {children}
  </td>
)

/** A market that is not open is a link to it. */
const MarketCell = ({ symbol, open }: { symbol: string; open: string }) => (
  <td className="py-1.5 pr-3 font-semibold">
    {symbol === open ? (
      baseOf(symbol)
    ) : (
      <Link
        href={pathTo(`/trade/${symbol}`)}
        className="inline-flex min-h-8 items-center underline underline-offset-4 hover:text-muted-foreground"
      >
        {baseOf(symbol)}
      </Link>
    )}
  </td>
)

const SideCell = ({ side }: { side: "buy" | "sell" }) => (
  <td className={`py-1.5 pr-3 ${side === "buy" ? "text-up" : "text-down"}`}>
    {side === "buy" ? "Buy" : "Sell"}
  </td>
)
