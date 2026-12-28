import {
  Book,
  otherSide,
  type BookEvent,
  type Kind,
  type Side,
} from "@/lib/order-book"
import { MICRO, worth, type Market } from "./market"
import type { RealBook } from "./real-book"

/**
 * A fake exchange around a book of prices, called the real book below even when it is the dummy
 * one. It is copied into our own order book, where the visitor's orders wait and trade by the same
 * rules. Nothing is ever sent to a real exchange.
 *
 * - What the visitor buys stays bought: that size is missing here until the real level goes.
 * - A waiting order trades only when a real order reaches its price. Real queues ahead of it are
 *   not known, so this is a guess that leans against the visitor.
 *
 * Money is whole millionths of a dollar and sizes are whole lots, so nothing is lost to rounding.
 */

export const START_MONEY = 10_000 * MICRO
/** Of the trade's value, in hundredths of a percent. The real exchange's lowest tier, December 2026. */
export const FEES = { maker: 8, taker: 10 } as const
/** How much of the real book is copied, on each side. */
export const COPIED = 60

const YOU = "you"
const REAL = "real"

export interface OpenOrder {
  id: string
  symbol: string
  side: Side
  kind: Kind
  /** In ticks. Only orders with a price can wait. */
  price: number
  size: number
  left: number
  /** Set aside for it: millionths of a dollar for a buy, lots for a sell. */
  held: number
  at: number
}

export interface Fill {
  id: number
  order: string
  symbol: string
  side: Side
  role: "maker" | "taker"
  price: number
  size: number
  /** Millionths of a dollar. */
  value: number
  fee: number
  at: number
}

export interface Account {
  version: 1
  /** Everything ever put in, in millionths of a dollar. */
  deposited: number
  /** Free to use. What open orders set aside is not in here. */
  cash: number
  /** Free lots for each symbol. */
  coins: Record<string, number>
  orders: OpenOrder[]
  fills: Fill[]
  next: number
}

export const newAccount = (): Account => ({
  version: 1,
  deposited: START_MONEY,
  cash: START_MONEY,
  coins: {},
  orders: [],
  fills: [],
  next: 1,
})

export interface Ticket {
  side: Side
  kind: Kind
  size: number
  price: number | null
}

export type Outcome =
  | { ok: true; filled: number; value: number; waiting: number }
  | { ok: false; reason: string }

const fee = (value: number, role: Fill["role"]) =>
  Math.floor((value * FEES[role]) / 10_000)

/** Enough for the whole order at its own price and the higher fee. */
export const setAside = (market: Market, price: number, lots: number) => {
  const value = Math.ceil(worth(market, price, lots))
  return value + Math.ceil((value * FEES.taker) / 10_000)
}

const REASONS: Record<string, string> = {
  "it would trade at once":
    "This would trade at once, and you asked it only to wait.",
  "it cannot be filled completely":
    "The book does not hold that much at your price.",
}

export class FakeMarket {
  readonly market: Market
  readonly account: Account
  private readonly book = new Book()
  /** What the visitor took from each real level. It stays gone while that level stands. */
  private readonly taken = { buy: new Map<number, number>(), sell: new Map() }
  private readonly now: () => number

  constructor(market: Market, account: Account, now = Date.now) {
    this.market = market
    this.account = account
    this.now = now
    for (const order of this.open()) this.send(order, order.left)
  }

  open(): OpenOrder[] {
    return this.account.orders.filter((o) => o.symbol === this.market.symbol)
  }

  best(side: Side): number | null {
    return this.book.best(side)
  }

  depth(side: Side) {
    return this.book.depth(side).map(({ price, size, orders }) => ({
      price,
      size,
      mine: orders.reduce((n, o) => n + (o.owner === YOU ? o.size : 0), 0),
    }))
  }

  /** Copy the real book again. Orders that real prices have reached are filled. */
  mirror(real: Pick<RealBook, "bids" | "asks" | "levels">) {
    const sides = [
      {
        side: "buy" as const,
        all: real.bids,
        levels: real.levels("bids", COPIED),
      },
      {
        side: "sell" as const,
        all: real.asks,
        levels: real.levels("asks", COPIED),
      },
    ]
    const wanted = sides.map(({ side, all, levels }) => {
      const taken = this.taken[side]
      for (const price of taken.keys()) if (!all.has(price)) taken.delete(price)
      return new Map(
        levels.map(([price, lots]) => [
          price,
          Math.max(0, lots - (taken.get(price) ?? 0)),
        ])
      )
    })
    // Take away on both sides before adding, so old and new real levels never meet.
    const grow: [Side, number, number][] = []
    sides.forEach(({ side }, i) => {
      const missing = new Map(wanted[i])
      for (const order of [...this.book.orders.values()]) {
        if (order.owner !== REAL || order.side !== side) continue
        const size = missing.get(order.price) ?? 0
        if (size === order.size) missing.delete(order.price)
        else if (size > 0 && size < order.size) {
          const { id, price } = order
          this.book.apply({ type: "replace", id, size, price })
          missing.delete(price)
        } else this.book.apply({ type: "cancel", id: order.id })
      }
      for (const [price, size] of missing)
        if (size) grow.push([side, price, size])
    })
    for (const [side, price, size] of grow)
      this.settle(
        this.book.apply({
          type: "new",
          id: `${REAL}-${side}-${price}`,
          owner: REAL,
          side,
          size,
          kind: "limit",
          price,
        }),
        { side, price }
      )
  }

  place(ticket: Ticket): Outcome {
    const { market, account } = this
    const { side, kind, size } = ticket
    const price = kind === "market" ? null : ticket.price
    const no = (reason: string): Outcome => ({ ok: false, reason })
    if (!Number.isSafeInteger(size) || size <= 0) return no("Enter an amount.")
    if (kind !== "market" && !(Number.isSafeInteger(price) && price! > 0))
      return no("Enter a price.")
    if (kind === "market" && this.book.best(otherSide(side)) === null)
      return no("Nobody is on the other side right now.")

    let held = size
    if (side === "sell") {
      if (size > (account.coins[market.symbol] ?? 0))
        return no(`You do not have that much ${market.base}.`)
    } else {
      held =
        price === null ? this.priceToBuy(size) : setAside(market, price, size)
      if (held > account.cash) return no("You do not have enough fake dollars.")
    }

    const order: OpenOrder = {
      id: `${YOU}-${account.next++}`,
      symbol: market.symbol,
      side,
      kind,
      price: price ?? 0,
      size,
      left: size,
      held,
      at: this.now(),
    }
    this.takeHold(order, held)
    account.orders.push(order)
    const before = account.fills.length
    const refused = this.send(order, size)
    if (refused) return no(REASONS[refused] ?? `Refused: ${refused}.`)
    const fills = account.fills.slice(before)
    return {
      ok: true,
      filled: fills.reduce((n, f) => n + f.size, 0),
      value: fills.reduce((n, f) => n + f.value, 0),
      waiting: account.orders.includes(order) ? order.left : 0,
    }
  }

  cancel(id: string) {
    this.settle(this.book.apply({ type: "cancel", id }))
  }

  /** The most that can be bought now with this much money, fee included. */
  canBuy(money: number, limit: number | null): number {
    const { market } = this
    if (limit !== null) {
      let lots = Math.floor(
        money / (worth(market, limit, 1) * (1 + FEES.taker / 10_000))
      )
      while (lots > 0 && setAside(market, limit, lots) > money) lots--
      return lots
    }
    let lots = 0
    let left = money
    for (const level of this.depth("sell")) {
      const each = worth(market, level.price, 1) * (1 + FEES.taker / 10_000)
      const take = Math.min(level.size - level.mine, Math.floor(left / each))
      lots += take
      left -= take * each
      if (take < level.size - level.mine) break
    }
    while (lots > 0 && this.priceToBuy(lots) > money) lots--
    return lots
  }

  /** What a market order for this size would cost now, fee included, rounded up. */
  priceToBuy(size: number): number {
    let left = size
    let total = 0
    for (const level of this.depth("sell")) {
      const take = Math.min(left, level.size - level.mine)
      total += Math.ceil(worth(this.market, level.price, take))
      left -= take
      if (left === 0) break
    }
    return total + Math.ceil((total * FEES.taker) / 10_000)
  }

  /** Returns why it was refused, or null. */
  private send(order: OpenOrder, size: number): string | null {
    const { id, side, price } = order
    // An order that waited through a page reload is an ordinary limit order by now.
    const kind =
      size === order.size && order.left === size ? order.kind : "limit"
    const events = this.book.apply({
      type: "new",
      id,
      owner: YOU,
      side,
      size,
      kind,
      price: kind === "market" ? null : price,
    })
    this.settle(events)
    const refused = events.find((e) => e.type === "rejected")
    return refused?.type === "rejected" ? refused.reason : null
  }

  /** Turn what happened in the book into money and coins. */
  private settle(
    events: BookEvent[],
    arriving?: { side: Side; price: number }
  ) {
    for (const event of events) {
      if (event.type === "traded") {
        const makerIsYou = event.maker.startsWith(YOU)
        const order = this.find(makerIsYou ? event.maker : event.taker)
        if (!order) continue
        this.fill(
          order,
          event.price,
          event.size,
          makerIsYou ? "maker" : "taker"
        )
        const from = arriving ?? {
          side: otherSide(order.side),
          price: event.price,
        }
        const taken = this.taken[from.side]
        taken.set(from.price, (taken.get(from.price) ?? 0) + event.size)
      } else if (event.type === "cancelled" || event.type === "rejected") {
        const order = this.find(event.id)
        if (order) this.close(order)
      }
    }
  }

  private find(id: string) {
    return this.account.orders.find((o) => o.id === id)
  }

  private fill(
    order: OpenOrder,
    price: number,
    size: number,
    role: Fill["role"]
  ) {
    const { account, market } = this
    const value = Math.floor(worth(market, price, size))
    const cost = fee(value, role)
    const { symbol, side, id } = order
    order.left -= size
    if (side === "buy") {
      const rest = order.held - value - cost
      const needed =
        order.left === 0
          ? 0
          : order.kind === "market"
            ? rest
            : Math.min(rest, setAside(market, order.price, order.left))
      account.cash += rest - needed
      order.held = needed
      account.coins[symbol] = (account.coins[symbol] ?? 0) + size
    } else {
      order.held -= size
      account.cash += value - cost
    }
    account.fills.push({
      id: account.next++,
      order: id,
      symbol,
      side,
      role,
      price,
      size,
      value,
      fee: cost,
      at: this.now(),
    })
    if (order.left === 0) this.close(order)
  }

  private takeHold(order: OpenOrder, amount: number) {
    if (order.side === "buy") this.account.cash -= amount
    else this.account.coins[order.symbol] -= amount
  }

  private close(order: OpenOrder) {
    this.takeHold(order, -order.held)
    order.held = 0
    this.account.orders.splice(this.account.orders.indexOf(order), 1)
  }
}

/**
 * A second set of books. Work out the money and coins again from the fills alone, and stop if they
 * differ from the account by a millionth of a dollar or a single lot.
 */
export function checkBooks(account: Account) {
  let cash = account.deposited
  const coins: Record<string, number> = {}
  for (const f of account.fills) {
    const sign = f.side === "buy" ? 1 : -1
    cash -= sign * f.value + f.fee
    coins[f.symbol] = (coins[f.symbol] ?? 0) + sign * f.size
  }
  const held: Record<string, number> = {}
  let heldCash = 0
  for (const o of account.orders) {
    if (o.left < 1 || o.held < 0) throw new Error(`Order ${o.id} is broken`)
    if (o.side === "buy") heldCash += o.held
    else held[o.symbol] = (held[o.symbol] ?? 0) + o.held
  }
  if (account.cash < 0 || cash !== account.cash + heldCash)
    throw new Error("The fake dollars do not add up")
  for (const symbol of new Set([
    ...Object.keys(coins),
    ...Object.keys(account.coins),
  ])) {
    const free = account.coins[symbol] ?? 0
    if (free < 0 || (coins[symbol] ?? 0) !== free + (held[symbol] ?? 0))
      throw new Error(`The ${symbol} does not add up`)
  }
}

const whole = (v: unknown): v is number => Number.isSafeInteger(v)

/** A saved account, or null if it is damaged. A visitor can edit what the browser keeps. */
export function readAccount(text: string | null): Account | null {
  try {
    const a = JSON.parse(text ?? "") as Account
    const good =
      a.version === 1 &&
      whole(a.deposited) &&
      whole(a.cash) &&
      whole(a.next) &&
      Object.values(a.coins).every(whole) &&
      a.orders.every(
        (o) =>
          [o.price, o.size, o.left, o.held, o.at].every(whole) &&
          typeof o.symbol === "string" &&
          o.id.startsWith(`${YOU}-`) &&
          o.price > 0 &&
          (o.side === "buy" || o.side === "sell")
      ) &&
      a.fills.every((f) => [f.price, f.size, f.value, f.fee, f.at].every(whole))
    if (!good) return null
    checkBooks(a)
    return a
  } catch {
    return null
  }
}
