import { useEffect, useState } from "react"
import { baseOf } from "@/exchange/lib/market"
import { TRADING, type Mode } from "@/exchange/lib/modes"
import { Session } from "@/exchange/lib/session"
import { useMediaQuery } from "@/exchange/lib/use-media-query"
import { SessionContext, useSession } from "@/exchange/lib/use-session"
import { Account } from "./account"
import { ChartPanel } from "./chart-panel"
import { Depth } from "./depth"
import { MarketBar } from "./market-bar"
import { OrderFormProvider, useOrderForm, type Side } from "./order-form"
import { Panel } from "./panel"
import { Sheet } from "./sheet"
import { Tabs } from "./tabs"
import { Ticket } from "./ticket"
import { Trades } from "./trades"

/** `symbol` never changes in here: the page gives a new market a new screen. */
export function TradeScreen({ symbol }: { symbol: string }) {
  const [session] = useState(() => new Session(symbol))
  useEffect(() => session.open(), [session])
  return (
    <SessionContext value={session}>
      <OrderFormProvider>
        <Screen symbol={symbol} />
      </OrderFormProvider>
    </SessionContext>
  )
}

type Tab = { value: "fake" | "real" | "trades"; label: string }

/** Dummy prices need one book, with your orders in it. Live prices show the real one. */
const booksOf = (mode: Mode): Tab[] =>
  mode === "dummy"
    ? [
        { value: "fake", label: "Order book" },
        { value: "trades", label: "Trades" },
      ]
    : [
        ...(TRADING.live
          ? [{ value: "fake" as const, label: "Fake book" }]
          : []),
        { value: "real", label: "Live book" },
        { value: "trades", label: "Live trades" },
      ]

function Screen({ symbol }: { symbol: string }) {
  const { mode } = useSession()
  const trades = TRADING[mode]
  const books = booksOf(mode)
  const wide = useMediaQuery("(min-width: 860px)")
  const ticketBeside = useMediaQuery("(min-width: 1180px)")
  const sideBySide = useMediaQuery("(min-width: 1600px)")
  return (
    <main
      id="main"
      className="flex min-h-[34rem] flex-1 flex-col gap-3 overflow-hidden p-3 min-[1180px]:flex-row"
    >
      <h1 className="sr-only">
        {trades
          ? `Trade fake ${baseOf(symbol)}`
          : `Watch live ${baseOf(symbol)} prices`}
      </h1>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
        <MarketBar market={symbol} />
        {wide ? (
          <div className="flex min-h-0 flex-1 gap-3">
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <ChartPanel market={symbol} className="min-h-0 flex-1" />
              {trades && <Account className="h-56 flex-none" />}
            </div>
            {sideBySide ? (
              books.map((book) => (
                <Books key={book.value} symbol={symbol} options={[book]} />
              ))
            ) : (
              <Books symbol={symbol} options={books} />
            )}
          </div>
        ) : (
          <Phone symbol={symbol} books={books} />
        )}
      </div>
      {!trades ? null : ticketBeside ? (
        <Panel className="w-[300px] flex-none">
          <div className="min-h-0 flex-1 thin-scrollbar overflow-y-auto">
            <Ticket />
          </div>
        </Panel>
      ) : (
        <TicketSheet symbol={symbol} />
      )}
    </main>
  )
}

function Books({
  symbol,
  options,
}: {
  symbol: string
  options: readonly Tab[]
}) {
  const [tab, setTab] = useState(options[0].value)
  const open = options.some((o) => o.value === tab) ? tab : options[0].value
  return (
    <Panel
      className="w-[270px] flex-none"
      header={
        <Tabs
          className="w-full"
          label="Which book"
          options={options}
          value={open}
          onChange={setTab}
        />
      }
    >
      {open === "trades" ? (
        <Trades market={symbol} />
      ) : (
        <Depth key={open} which={open} />
      )}
    </Panel>
  )
}

function Phone({ symbol, books }: { symbol: string; books: Tab[] }) {
  const { mode } = useSession()
  const [tab, setTab] = useState<Tab["value"] | "chart" | "account">("chart")
  const fill = "min-h-0 flex-1"
  return (
    <>
      <Tabs
        className="flex-none"
        label="What to show"
        options={[
          { value: "chart", label: "Chart" },
          ...books,
          ...(TRADING[mode]
            ? [{ value: "account" as const, label: "You" }]
            : []),
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "chart" ? (
        <ChartPanel market={symbol} className={fill} />
      ) : tab === "account" ? (
        <Account className={fill} />
      ) : (
        <Panel className={fill}>
          {tab === "trades" ? (
            <Trades market={symbol} />
          ) : (
            <Depth key={tab} which={tab} />
          )}
        </Panel>
      )}
    </>
  )
}

/** Where there is no room beside the chart, the ticket slides up. */
function TicketSheet({ symbol }: { symbol: string }) {
  const {
    side,
    setSide,
    ticketOpen: open,
    setTicketOpen: setOpen,
  } = useOrderForm()
  const { market, fake } = useSession()
  if (market && !fake) return null
  const start = (next: Side) => () => {
    setSide(next)
    setOpen(true)
  }
  const big =
    "h-12 rounded-xl text-base font-semibold text-background transition-[filter,scale] hover:brightness-110 active:scale-[0.98]"
  return (
    <>
      <div className="grid flex-none grid-cols-2 gap-2 pb-[env(safe-area-inset-bottom)]">
        <button type="button" onClick={start("buy")} className={`${big} bg-up`}>
          Buy fake {baseOf(symbol)}
        </button>
        <button
          type="button"
          onClick={start("sell")}
          className={`${big} bg-down`}
        >
          Sell fake {baseOf(symbol)}
        </button>
      </div>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={side === "buy" ? "Buy" : "Sell"}
      >
        <Ticket />
      </Sheet>
    </>
  )
}
