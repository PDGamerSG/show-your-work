import { useEffect, useMemo, useState } from "react"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  formatCompact,
  formatPercent,
  formatPrice,
} from "@/exchange/lib/format"
import { holdings, worthNow, type Holding } from "@/exchange/lib/holdings"
import {
  baseOf,
  inDollars,
  isPerp,
  MICRO,
  quoteOf,
  showLots,
} from "@/exchange/lib/market"
import { currentMode, MONEY, pathTo } from "@/exchange/lib/modes"
import { pricesOf } from "@/exchange/lib/prices"
import type { Ticker } from "@/exchange/lib/rest"
import { currentAccount } from "@/exchange/lib/session"
import { useFavorites } from "@/exchange/lib/use-favorites"
import { useChanges } from "@/exchange/lib/use-session"
import { PerpBadge } from "./badge"
import { CoinLogo } from "./coin-logo"
import { Chevron, SearchIcon } from "./icons"
import { Link } from "./link"
import { RangeMeter } from "./range-meter"
import { Skeleton } from "./skeleton"
import { Spark } from "./spark"
import { Star } from "./star"
import { Tabs } from "./tabs"

type SortKey = "symbol" | "lastPrice" | "quoteVolume" | "priceChangePercent"
type Sort = { key: SortKey; dir: "asc" | "desc" }
type Filter = "all" | "favorites" | "gainers" | "losers"
type Kind = "spot" | "perpetual" | "all"

const PAGE_SIZE = 12
const REFRESH_MS = { dummy: 2_000, live: 10_000 }
const FEATURED = {
  dummy: ["EUR_USD", "GBP_USD", "JPY_USD"],
  live: ["BTC_USDC", "ETH_USDC", "SOL_USDC"],
}
const NAMES: Record<string, string> = {
  BTC: "Bitcoin",
  ETH: "Ethereum",
  SOL: "Solana",
  USDT: "Tether",
  SUI: "Sui",
  XRP: "XRP",
  DOGE: "Dogecoin",
  AAVE: "Aave",
  LINK: "Chainlink",
  AVAX: "Avalanche",
  BNB: "BNB",
  HYPE: "Hyperliquid",
  ADA: "Cardano",
  EUR: "Euro",
  JPY: "Japanese yen",
  GBP: "British pound",
  CHF: "Swiss franc",
  AUD: "Australian dollar",
  NZD: "New Zealand dollar",
  CAD: "Canadian dollar",
  SEK: "Swedish krona",
  NOK: "Norwegian krone",
}
const nameOf = (symbol: string) => NAMES[baseOf(symbol)] ?? baseOf(symbol)
const move = (t: Ticker) => Number(t.priceChangePercent)
const tone = (t: Ticker) => (move(t) >= 0 ? "text-up" : "text-down")
const plain = (text: string) => text.toLowerCase().replace(/[/_\s]/g, "")
const dollars = (micro: number) => `$${formatPrice(micro / MICRO, 2)}`

/** Every market of the open section, with a way to trade or watch each one. */
export function Markets() {
  const mode = currentMode()
  const trades = mode === "dummy"
  const [tickers, setTickers] = useState<Ticker[]>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    const load = () =>
      pricesOf(mode)
        .getTickers()
        .then(
          (found) => {
            if (!current) return
            setTickers(found)
            setFailed(false)
          },
          () => current && setFailed(true)
        )
    void load()
    const timer = setInterval(load, REFRESH_MS[mode])
    return () => {
      current = false
      clearInterval(timer)
    }
  }, [mode, attempt])

  return (
    <div className="flex flex-col gap-5">
      {trades ? <YourMoney /> : <Totals tickers={tickers} />}
      {failed && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-5 py-3"
        >
          <p className="text-sm">
            {tickers
              ? "These prices may be old. We keep trying."
              : "Prices cannot be reached right now."}
          </p>
          <Button variant="outline" onClick={() => setAttempt(attempt + 1)}>
            Try again
          </Button>
        </div>
      )}
      <Featured
        tickers={tickers}
        symbols={FEATURED[mode]}
        hidden={failed && !tickers}
      />
      {tickers && <Movers tickers={tickers} />}
      <Directory tickers={tickers} trades={trades} failed={failed} />
    </div>
  )
}

/** What the visitor has, in one line, so the page starts with something of their own. */
function YourMoney() {
  useChanges()
  const account = currentAccount()
  const { total, change } = worthNow(account, holdings(account))
  const facts: [string, string, string?][] = [
    ["Worth now", dollars(total)],
    [
      "Against what you put in",
      `${change < 0 ? "−" : change > 0 ? "+" : ""}${dollars(Math.abs(change))}`,
      change < 0 ? "text-down" : change > 0 ? "text-up" : "",
    ],
    ["Free to spend", dollars(account.cash)],
    ["Waiting orders", String(account.orders.length)],
  ]
  return (
    <dl
      aria-label="Your fake money"
      className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-xl border border-border bg-card px-5 py-4 sm:grid-cols-4"
    >
      {facts.map(([name, value, colour]) => (
        <div key={name}>
          <dt className="text-xs text-muted-foreground">{name}</dt>
          <dd
            className={`mt-1 text-lg font-semibold tabular-nums sm:text-xl ${colour ?? ""}`}
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function Totals({ tickers }: { tickers?: Ticker[] }) {
  const facts: [string, string][] = [
    ["Markets", tickers ? String(tickers.length) : "—"],
    [
      `Traded in 24 hours, ${MONEY.live}`,
      tickers
        ? `$${formatCompact(tickers.filter((t) => inDollars(t.symbol)).reduce((n, t) => n + Number(t.quoteVolume || 0), 0))}`
        : "—",
    ],
    [
      "Rising",
      tickers ? String(tickers.filter((t) => move(t) > 0).length) : "—",
    ],
    [
      "Falling",
      tickers ? String(tickers.filter((t) => move(t) < 0).length) : "—",
    ],
  ]
  return (
    <dl
      aria-label="All live markets"
      className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-xl border border-border bg-card px-5 py-4 sm:grid-cols-4"
    >
      {facts.map(([name, value]) => (
        <div key={name}>
          <dt className="text-xs text-muted-foreground">{name}</dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums sm:text-xl">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function Featured({
  tickers,
  symbols,
  hidden,
}: {
  tickers?: Ticker[]
  symbols: string[]
  hidden: boolean
}) {
  if (hidden) return null
  return (
    <section aria-label="Main markets" className="grid gap-3 sm:grid-cols-3">
      {symbols.map((symbol) => {
        const t = tickers?.find((x) => x.symbol === symbol)
        if (!t)
          return tickers ? null : (
            <div
              key={symbol}
              className="h-36 rounded-xl border border-border bg-card p-4"
            >
              <Skeleton className="h-8 w-28" />
              <Skeleton className="mt-4 h-7 w-36" />
            </div>
          )
        return (
          <Link
            key={symbol}
            href={pathTo(`/trade/${symbol}`)}
            className="group block rounded-xl border border-border bg-card p-4 transition-[border-color,background-color,scale] hover:border-foreground/40 hover:bg-foreground/[0.03] active:scale-[0.99]"
          >
            <span className="flex items-center gap-3">
              <CoinLogo asset={baseOf(symbol)} className="h-9 w-9" />
              <span className="min-w-0">
                <span className="block text-sm font-semibold">
                  {nameOf(symbol)}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {baseOf(symbol)} / {quoteOf(symbol)}
                </span>
              </span>
              <Chevron className="ml-auto h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
            </span>
            <span className="mt-3 flex items-end justify-between gap-4">
              <span className="flex-none">
                <span className="block text-2xl leading-8 font-semibold tracking-tight tabular-nums">
                  {formatPrice(t.lastPrice)}
                </span>
                <span className={`text-sm font-medium tabular-nums ${tone(t)}`}>
                  {formatPercent(t.priceChangePercent)}
                </span>
              </span>
              <Spark
                symbol={symbol}
                up={move(t) >= 0}
                className="h-11 w-24 min-w-0 shrink"
              />
            </span>
          </Link>
        )
      })}
    </section>
  )
}

/** The three that moved most, up and down. Each opens its market. */
function Movers({ tickers }: { tickers: Ticker[] }) {
  const spot = tickers.filter((t) => !isPerp(t.symbol) && inDollars(t.symbol))
  const by = [...spot].sort((a, b) => move(b) - move(a))
  const lists: [string, Ticker[]][] = [
    ["Rising most", by.filter((t) => move(t) > 0).slice(0, 3)],
    [
      "Falling most",
      by
        .filter((t) => move(t) < 0)
        .slice(-3)
        .reverse(),
    ],
  ]
  return (
    <section
      aria-label="What moved most in 24 hours"
      className="grid gap-x-8 gap-y-3 lg:grid-cols-2"
    >
      {lists.map(([title, list]) => (
        <div key={title} className="flex flex-wrap items-center gap-2">
          <h2 className="w-24 text-sm text-muted-foreground">{title}</h2>
          {list.length === 0 && <p className="text-sm">None right now.</p>}
          {list.map((t) => (
            <Link
              key={t.symbol}
              href={pathTo(`/trade/${t.symbol}`)}
              className={buttonVariants({
                variant: "outline",
                className: "min-h-10 gap-2 px-3 text-sm",
              })}
            >
              {baseOf(t.symbol)}
              <span className={`font-medium tabular-nums ${tone(t)}`}>
                {formatPercent(t.priceChangePercent)}
              </span>
            </Link>
          ))}
        </div>
      ))}
    </section>
  )
}

const COLUMNS: { label: string; key: SortKey | null; className: string }[] = [
  { label: "Market", key: "symbol", className: "text-left" },
  { label: "Price", key: "lastPrice", className: "text-right" },
  {
    label: "24h change",
    key: "priceChangePercent",
    className: "hidden text-right sm:table-cell",
  },
  { label: "Last 24 hours", key: null, className: "hidden md:table-cell" },
  { label: "Low to high", key: null, className: "hidden 2xl:table-cell" },
  {
    label: "24h volume",
    key: "quoteVolume",
    className: "hidden text-right split:table-cell",
  },
]

function Directory({
  tickers,
  trades,
  failed,
}: {
  tickers?: Ticker[]
  trades: boolean
  failed: boolean
}) {
  useChanges()
  const [sort, setSort] = useState<Sort>({ key: "quoteVolume", dir: "desc" })
  const [filter, setFilter] = useState<Filter>("all")
  const [kind, setKind] = useState<Kind>("spot")
  const [query, setQuery] = useState("")
  const [page, setPage] = useState(0)
  const { favorites, toggle, isFavorite } = useFavorites()
  const held = trades ? holdings(currentAccount()) : []

  const rows = useMemo(() => {
    const wanted = plain(query)
    return tickers
      ?.filter((t) => {
        if (kind !== "all" && isPerp(t.symbol) !== (kind === "perpetual"))
          return false
        if (filter === "favorites" && !favorites.includes(t.symbol))
          return false
        if (filter === "gainers" && move(t) <= 0) return false
        if (filter === "losers" && move(t) >= 0) return false
        return (
          plain(t.symbol).includes(wanted) ||
          plain(nameOf(t.symbol)).includes(wanted)
        )
      })
      .sort((a, b) => {
        const flip = sort.dir === "asc" ? 1 : -1
        return sort.key === "symbol"
          ? flip * nameOf(a.symbol).localeCompare(nameOf(b.symbol))
          : flip * (Number(a[sort.key]) - Number(b[sort.key]))
      })
  }, [tickers, query, kind, filter, favorites, sort])

  const pages = Math.max(1, Math.ceil((rows?.length ?? 0) / PAGE_SIZE))
  const open = Math.min(page, pages - 1)
  const shown = rows?.slice(open * PAGE_SIZE, (open + 1) * PAGE_SIZE)
  const mine = favorites.filter((s) => tickers?.some((t) => t.symbol === s))
  const columns = COLUMNS.length + (trades ? 2 : 1)
  const change =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value)
      setPage(0)
    }
  const sortBy = change((key: SortKey) =>
    setSort((now) =>
      now.key === key
        ? { key, dir: now.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "symbol" ? "asc" : "desc" }
    )
  )
  const narrowed = query !== "" || filter !== "all" || kind !== "spot"

  return (
    <section
      aria-label="All markets"
      className="overflow-hidden rounded-xl border border-border bg-card"
    >
      <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
        <Tabs
          size="md"
          label="Which markets"
          className="w-full lg:w-auto lg:min-w-96"
          options={[
            { value: "all", label: "All" },
            { value: "favorites", label: `★ Starred (${mine.length})` },
            { value: "gainers", label: "Rising" },
            { value: "losers", label: "Falling" },
          ]}
          value={filter}
          onChange={change(setFilter)}
        />
        {!trades && (
          <select
            aria-label="Kind of market"
            value={kind}
            onChange={(e) => change(setKind)(e.target.value as Kind)}
            className="h-11 rounded-lg border border-border bg-raised px-3 text-sm transition-colors hover:border-foreground/40"
          >
            <option value="spot">Spot</option>
            <option value="perpetual">Perpetuals</option>
            <option value="all">Both</option>
          </select>
        )}
        <div className="relative lg:ml-auto lg:w-64">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            autoComplete="off"
            spellCheck={false}
            aria-label="Search markets"
            value={query}
            onChange={(e) => change(setQuery)(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && change(setQuery)("")}
            placeholder={trades ? "Search, for example yen" : "Search markets"}
            className="h-11 w-full rounded-lg border border-border bg-raised pr-11 pl-9 text-sm transition-colors placeholder:text-muted-foreground hover:border-foreground/40"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear the search"
              onClick={() => change(setQuery)("")}
              className="absolute top-1/2 right-1 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-lg text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
            >
              ×
            </button>
          )}
        </div>
      </div>
      <table className="market-table w-full">
        <caption className="sr-only">
          Markets. Use a column heading to sort.
        </caption>
        <thead>
          <tr>
            {COLUMNS.map(({ label, key, className }) => (
              <th
                key={label}
                scope="col"
                aria-sort={
                  key && sort.key === key
                    ? sort.dir === "asc"
                      ? "ascending"
                      : "descending"
                    : undefined
                }
                className={`market-cell font-normal ${className}`}
              >
                {key ? (
                  <SortButton
                    label={label}
                    dir={sort.key === key ? sort.dir : null}
                    onClick={() => sortBy(key)}
                  />
                ) : (
                  <span className="text-xs text-muted-foreground">{label}</span>
                )}
              </th>
            ))}
            {trades && (
              <th
                scope="col"
                className="market-cell hidden text-right text-xs font-normal text-muted-foreground split:table-cell"
              >
                You hold
              </th>
            )}
            <th scope="col" className="market-cell">
              <span className="sr-only">{trades ? "Trade" : "Watch"}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {!rows &&
            !failed &&
            Array.from({ length: 9 }, (_, i) => (
              <tr key={i} className="border-t border-border/70">
                <td colSpan={columns} className="market-cell">
                  <Skeleton className="h-9 w-full" />
                </td>
              </tr>
            ))}
          {shown?.map((t) => (
            <Row
              key={t.symbol}
              ticker={t}
              trades={trades}
              held={held.find((h) => h.market.symbol === t.symbol)}
              starred={isFavorite(t.symbol)}
              onStar={() => toggle(t.symbol)}
            />
          ))}
        </tbody>
      </table>
      {rows?.length === 0 && (
        <div className="flex flex-col items-center gap-3 border-t border-border px-5 py-12 text-center">
          <p>
            {filter === "favorites" && !query
              ? "Press the star beside a market to keep it here."
              : filter === "gainers" && !query
                ? "Nothing is rising right now."
                : filter === "losers" && !query
                  ? "Nothing is falling right now."
                  : `No market matches “${query}”.`}
          </p>
          {narrowed && (
            <Button
              variant="outline"
              onClick={() => {
                setQuery("")
                setFilter("all")
                setKind("spot")
                setPage(0)
              }}
            >
              Show all markets
            </Button>
          )}
        </div>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm">
          <span aria-live="polite" className="text-muted-foreground">
            {open * PAGE_SIZE + 1} to{" "}
            {Math.min((open + 1) * PAGE_SIZE, rows!.length)} of {rows!.length}
          </span>
          <span className="flex gap-2">
            <Button
              variant="outline"
              disabled={open === 0}
              onClick={() => setPage(open - 1)}
            >
              <Chevron direction="left" /> Back
            </Button>
            <Button
              variant="outline"
              disabled={open === pages - 1}
              onClick={() => setPage(open + 1)}
            >
              Next <Chevron />
            </Button>
          </span>
        </div>
      )}
    </section>
  )
}

function SortButton({
  label,
  dir,
  onClick,
}: {
  label: string
  dir: Sort["dir"] | null
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`-mx-2 inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 text-xs whitespace-nowrap transition-colors hover:bg-foreground/5 hover:text-foreground ${dir ? "font-semibold text-foreground" : "text-muted-foreground"}`}
    >
      {label}
      <svg viewBox="0 0 10 14" aria-hidden="true" className="h-3.5 w-2.5">
        <path
          d="M5 1 9 6H1Z"
          fill="currentColor"
          opacity={dir === "asc" ? 1 : 0.3}
        />
        <path
          d="M5 13 1 8h8Z"
          fill="currentColor"
          opacity={dir === "desc" ? 1 : 0.3}
        />
      </svg>
    </button>
  )
}

function Row({
  ticker: t,
  trades,
  held,
  starred,
  onStar,
}: {
  ticker: Ticker
  trades: boolean
  held?: Holding
  starred: boolean
  onStar: () => void
}) {
  const base = baseOf(t.symbol)
  const href = pathTo(`/trade/${t.symbol}`)
  const percent = (
    <span className={`tabular-nums ${tone(t)}`}>
      {formatPercent(t.priceChangePercent)}
    </span>
  )
  return (
    <tr className="border-t border-border/70 transition-colors hover:bg-foreground/[0.04]">
      <td className="market-cell">
        <div className="flex items-center gap-1 sm:gap-2">
          <Star
            active={starred}
            onToggle={onStar}
            label={nameOf(t.symbol)}
            className="-ml-2"
          />
          <Link href={href} className="group flex min-w-0 items-center gap-3">
            <CoinLogo
              asset={base}
              className="h-8 w-8 flex-none max-[26rem]:hidden"
            />
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 text-sm font-semibold group-hover:underline">
                {base}
                {isPerp(t.symbol) && <PerpBadge />}
              </span>
              <span className="block text-xs leading-4 text-muted-foreground">
                {nameOf(t.symbol)}
              </span>
            </span>
          </Link>
        </div>
      </td>
      <td className="market-cell text-right text-sm whitespace-nowrap tabular-nums">
        {formatPrice(t.lastPrice)}
        <span className="block text-xs sm:hidden">{percent}</span>
      </td>
      <td className="market-cell hidden text-right text-sm sm:table-cell">
        {percent}
      </td>
      <td className="market-cell hidden md:table-cell">
        <Spark
          symbol={t.symbol}
          up={move(t) >= 0}
          className="h-8 w-full min-w-24"
        />
      </td>
      <td className="market-cell hidden 2xl:table-cell">
        <RangeMeter low={t.low} high={t.high} last={t.lastPrice} />
      </td>
      <td className="market-cell hidden text-right text-sm whitespace-nowrap text-muted-foreground tabular-nums split:table-cell">
        {formatCompact(t.quoteVolume)}
      </td>
      {trades && (
        <td className="market-cell hidden text-right text-sm whitespace-nowrap tabular-nums split:table-cell">
          {held ? (
            <>
              {Number(showLots(held.market, held.lots)).toLocaleString("en-US")}
              <span className="block text-xs text-muted-foreground">
                {dollars(held.value)}
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">nothing</span>
          )}
        </td>
      )}
      <td className="market-cell w-0 text-right">
        <Link
          href={href}
          aria-label={`${trades ? "Trade" : "Watch"} ${nameOf(t.symbol)}`}
          className={buttonVariants({
            variant: "outline",
            className: "min-h-10 px-3.5 text-sm",
          })}
        >
          {trades ? "Trade" : "Watch"}
        </Link>
      </td>
    </tr>
  )
}
