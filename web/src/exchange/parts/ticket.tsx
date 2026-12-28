import { useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { FEES, setAside, type Fill } from "@/exchange/lib/fake"
import { formatPrice } from "@/exchange/lib/format"
import {
  MICRO,
  showLots,
  showTicks,
  toLots,
  toLotsDown,
  toTicks,
  worth,
} from "@/exchange/lib/market"
import { currentMode, MONEY, TRADING } from "@/exchange/lib/modes"
import { currentAccount } from "@/exchange/lib/session"
import { useSession } from "@/exchange/lib/use-session"
import type { Kind } from "@/lib/order-book"
import { CoinLogo } from "./coin-logo"
import { useOrderForm } from "./order-form"
import { Tabs } from "./tabs"
import { WhatHappened } from "./what-happened"

const KINDS: { value: Kind; label: string; means: string }[] = [
  {
    value: "market",
    label: "Market",
    means: "Trades now, at the best prices there are.",
  },
  {
    value: "limit",
    label: "Limit",
    means: "Trades up to your price. The rest waits.",
  },
  {
    value: "post_only",
    label: "Post only",
    means: "Only waits. Refused if it would trade at once.",
  },
  {
    value: "ioc",
    label: "IOC",
    means: "Trades what it can now. The rest is cancelled.",
  },
  { value: "fok", label: "FOK", means: "All of it now, or none of it." },
]

const dollars = (micro: number) => formatPrice(micro / MICRO, 2)

export function Ticket() {
  const session = useSession()
  const { market, fake, real, status } = session
  const {
    side,
    setSide,
    type,
    setType,
    price,
    setPrice,
    quantity,
    setQuantity,
  } = useOrderForm()
  const [said, setSaid] = useState<{ good: boolean; text: string } | null>(null)
  const [met, setMet] = useState<{ fills: Fill[]; middle: number | null }>()
  const form = useRef<HTMLFormElement>(null)
  const buying = side === "buy"
  const base = market?.base ?? session.symbol.split("_")[0]
  const quote = market?.quote ?? MONEY[currentMode()]

  if (market && !fake)
    return (
      <p className="p-5 text-sm leading-relaxed text-muted-foreground">
        {TRADING[session.mode]
          ? "You can watch this market, but not trade it here. Fake trading works for spot pairs priced in dollars."
          : "You can watch live prices, but not trade on them."}
      </p>
    )

  const account = currentAccount()
  const coins = account.coins[session.symbol] ?? 0
  const ticks = market && type !== "market" ? toTicks(market, price) : null
  const lots = market ? toLots(market, quantity) : 0
  const most =
    !fake || (type !== "market" && !(ticks! > 0))
      ? 0
      : buying
        ? fake.canBuy(account.cash, ticks)
        : coins
  const cost =
    !market || !fake || !(lots > 0)
      ? 0
      : buying
        ? ticks === null
          ? fake.priceToBuy(lots)
          : ticks > 0
            ? setAside(market, ticks, lots)
            : 0
        : Math.floor(
            worth(market, ticks ?? fake.best("buy") ?? 0, lots) *
              (1 - FEES.taker / 10_000)
          )
  const share = most > 0 ? Math.min(100, (lots / most) * 100) : 0
  const setShare = (percent: number) => {
    if (!market) return
    const size = toLotsDown(
      market,
      ((most / 10 ** market.sizeDigits) * percent) / 100
    )
    setQuantity(size > 0 ? showLots(market, size) : "")
  }
  const realBest = real?.levels(buying ? "asks" : "bids", 1)[0]?.[0]

  const submit = () => {
    if (!market) return
    // Say what is missing, and go to it.
    const missing =
      type !== "market" && !(ticks! > 0)
        ? "Price"
        : !(lots > 0)
          ? "Amount"
          : null
    if (missing) {
      form.current
        ?.querySelector<HTMLInputElement>(`#field-${missing}`)
        ?.focus()
      setMet(undefined)
      return setSaid({
        good: false,
        text: `Enter ${missing === "Price" ? "a price" : "an amount"} first.`,
      })
    }
    const best = (name: "bids" | "asks") => real?.levels(name, 1)[0]?.[0]
    const [bid, ask] = [best("bids"), best("asks")]
    const before = account.fills.length
    setMet(undefined)
    const outcome = session.place({
      side,
      kind: type,
      size: lots,
      price: ticks,
    })
    if (!outcome.ok) return setSaid({ good: false, text: outcome.reason })
    const { filled, value, waiting } = outcome
    const parts = []
    if (filled)
      parts.push(
        `${buying ? "Bought" : "Sold"} ${showLots(market, filled)} ${base} for ${dollars(value)} fake ${quote}.`
      )
    if (waiting)
      parts.push(`${showLots(market, waiting)} ${base} waits in the book.`)
    if (!filled && !waiting) parts.push("Nothing traded, so it was cancelled.")
    else if (filled + waiting < lots) parts.push("The rest was cancelled.")
    setSaid({ good: filled + waiting > 0, text: parts.join(" ") })
    setMet({
      fills: account.fills.slice(before),
      middle: bid && ask ? (bid + ask) / 2 : null,
    })
    if (filled || waiting) setQuantity("")
  }

  return (
    <form
      ref={form}
      noValidate
      className="flex flex-col gap-4 p-4"
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Place a fake order</h2>
        <span className="rounded border border-pen/60 px-2 py-0.5 text-[11px] text-pen">
          Fake money
        </span>
      </div>
      <Tabs
        size="md"
        label="Buy or sell"
        options={[
          { value: "buy", label: "Buy", activeClass: "bg-up/15 text-up" },
          { value: "sell", label: "Sell", activeClass: "bg-down/15 text-down" },
        ]}
        value={side}
        onChange={setSide}
      />
      <div>
        <div
          className="grid grid-cols-3 gap-1.5"
          role="group"
          aria-label="Kind of order"
        >
          {KINDS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={type === value}
              onClick={() => setType(value)}
              className={`min-h-9 rounded-lg border px-2 text-sm font-medium transition-[background-color,border-color,color,scale] active:scale-[0.97] ${type === value ? "border-foreground bg-foreground/10 text-foreground" : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="mt-2 min-h-8 px-1 text-xs leading-4 text-muted-foreground">
          {KINDS.find((k) => k.value === type)!.means}
        </p>
      </div>
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">You have</span>
        <span className="tabular-nums">
          {buying
            ? `${dollars(account.cash)} fake ${quote}`
            : `${market ? showLots(market, coins) : "0"} fake ${base}`}
        </span>
      </div>
      {type === "market" ? (
        <div className="flex h-12 items-center justify-between rounded-xl border border-dashed border-border px-3 text-sm">
          <span className="text-muted-foreground">Best price</span>
          <span className="tabular-nums">
            {market && realBest
              ? formatPrice(showTicks(market, realBest))
              : "—"}
          </span>
        </div>
      ) : (
        <Field
          label="Price"
          asset={quote}
          value={price}
          onChange={setPrice}
          action={
            market && realBest
              ? {
                  label: "Use the best price",
                  onClick: () => setPrice(showTicks(market, realBest)),
                }
              : undefined
          }
        />
      )}
      <Field
        label="Amount"
        asset={base}
        value={quantity}
        onChange={setQuantity}
      />
      <div className="flex flex-col gap-3">
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(share)}
          disabled={most === 0}
          onChange={(e) => setShare(Number(e.target.value))}
          aria-label="Share of what you have"
          className="h-6 w-full cursor-pointer disabled:cursor-default disabled:opacity-40"
          style={{ accentColor: `var(--${buying ? "for" : "against"})` }}
        />
        <div className="grid grid-cols-4 gap-2">
          {[25, 50, 75, 100].map((percent) => (
            <Button
              key={percent}
              variant="outline"
              disabled={most === 0}
              onClick={() => setShare(percent)}
              className="min-h-10 px-1 text-sm lg:min-h-9"
            >
              {percent === 100 ? "Max" : `${percent}%`}
            </Button>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
        <span className="text-muted-foreground">
          {buying
            ? "Most you pay, fee included"
            : "About what you get, after the fee"}
        </span>
        <span className="text-sm tabular-nums">{dollars(cost)}</span>
      </div>
      <button
        type="submit"
        disabled={status !== "live"}
        className={`h-12 rounded-xl text-base font-semibold text-background transition-[filter,scale] hover:brightness-110 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${buying ? "bg-up" : "bg-down"}`}
      >
        {status === "live"
          ? `${buying ? "Buy" : "Sell"} fake ${base}`
          : status === "failed"
            ? "No prices"
            : "Waiting for prices"}
      </button>
      <p
        role="status"
        className={`min-h-10 text-sm leading-5 ${said?.good ? "text-up" : "text-down"}`}
      >
        {said?.text}
      </p>
      {market && met && <WhatHappened market={market} {...met} />}
    </form>
  )
}

function Field({
  label,
  asset,
  value,
  onChange,
  action,
}: {
  label: string
  asset: string
  value: string
  onChange: (value: string) => void
  action?: { label: string; onClick: () => void }
}) {
  return (
    <div>
      <div className="mb-2 flex min-h-6 items-center justify-between text-xs text-muted-foreground">
        <label htmlFor={`field-${label}`}>{label}</label>
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className="min-h-7 rounded px-1 text-foreground underline underline-offset-2 hover:bg-foreground/10"
          >
            {action.label}
          </button>
        )}
      </div>
      <div className="relative">
        <input
          id={`field-${label}`}
          autoComplete="off"
          inputMode="decimal"
          placeholder="0"
          value={value}
          onChange={(e) => {
            // Digits and one point. Anything else is not typed.
            const [whole, ...rest] = e.target.value
              .replace(/[^0-9.]/g, "")
              .split(".")
            onChange(rest.length ? `${whole}.${rest.join("")}` : whole)
          }}
          className="h-12 w-full rounded-xl border border-border bg-foreground/5 pr-14 pl-3 text-right text-xl tabular-nums transition-colors placeholder:text-muted-foreground hover:border-foreground/40"
        />
        <CoinLogo
          asset={asset}
          className="pointer-events-none absolute top-1/2 right-3 h-6 w-6 -translate-y-1/2"
        />
      </div>
    </div>
  )
}
