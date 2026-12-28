/**
 * The browser's own order book. The same rules as src/orderbook/book.py, written again.
 * order-book.test.ts replays 1,500 commands and must get the same events as the Python book.
 *
 * Prices are whole ticks and sizes are whole numbers, so nothing is ever rounded.
 */

export type Side = "buy" | "sell"
export type Kind = "limit" | "market" | "ioc" | "fok" | "post_only"

export interface NewOrder {
  type: "new"
  id: string
  owner: string
  side: Side
  size: number
  kind: Kind
  /** A market order has none. */
  price: number | null
}
export type Command =
  | NewOrder
  | { type: "cancel"; id: string }
  | { type: "replace"; id: string; size: number; price: number }

export type BookEvent =
  | { type: "accepted"; id: string; side: Side; price: number; size: number }
  | {
      type: "traded"
      maker: string
      taker: string
      taker_side: Side
      price: number
      size: number
    }
  | { type: "reduced"; id: string; size: number }
  | { type: "cancelled"; id: string; size: number; reason: string }
  | { type: "rejected"; id: string; reason: string }

export interface Resting {
  id: string
  owner: string
  side: Side
  price: number
  size: number
}

export interface Level {
  price: number
  size: number
  /** First in line first. */
  orders: Resting[]
}

export const otherSide = (side: Side): Side => (side === "buy" ? "sell" : "buy")

const whole = (value: number | null) => Number.isInteger(value) && value! > 0

/** All waiting buys, or all waiting sells. */
class HalfBook {
  /** price -> waiting orders by id. A Map keeps the order they came in. */
  readonly levels = new Map<number, Map<string, Resting>>()
  /** Sorted, best price last. */
  readonly prices: number[] = []
  private readonly sign: number

  constructor(side: Side) {
    this.sign = side === "buy" ? 1 : -1
  }

  get best(): number | null {
    return this.prices.at(-1) ?? null
  }

  add(order: Resting) {
    let queue = this.levels.get(order.price)
    if (!queue) {
      queue = new Map()
      this.levels.set(order.price, queue)
      const after = this.prices.findIndex(
        (p) => this.sign * p > this.sign * order.price
      )
      this.prices.splice(after < 0 ? this.prices.length : after, 0, order.price)
    }
    queue.set(order.id, order)
  }

  remove(order: Resting) {
    const queue = this.levels.get(order.price)!
    queue.delete(order.id)
    if (queue.size === 0) {
      this.levels.delete(order.price)
      this.prices.splice(this.prices.indexOf(order.price), 1)
    }
  }
}

export class Book {
  readonly orders = new Map<string, Resting>()
  private readonly sides = {
    buy: new HalfBook("buy"),
    sell: new HalfBook("sell"),
  }

  /** The same commands always give the same book, so a list of commands is all we need to keep. */
  static after(commands: Command[]): { book: Book; events: BookEvent[][] } {
    const book = new Book()
    return { book, events: commands.map((command) => book.apply(command)) }
  }

  apply(command: Command): BookEvent[] {
    if (command.type === "new") return this.place(command)
    const order = this.orders.get(command.id)
    if (!order) return [rejected(command.id, "no such order is waiting")]
    if (command.type === "cancel") {
      this.drop(order)
      return [cancelled(order, "asked to")]
    }
    const { size, price } = command
    if (!whole(size))
      return [rejected(order.id, "size must be a whole number above zero")]
    if (!whole(price))
      return [
        rejected(order.id, "price must be a whole number of ticks above zero"),
      ]
    if (price === order.price && size <= order.size) {
      order.size = size
      return [{ type: "reduced", id: order.id, size }]
    }
    // A new price or a larger size is a new order at the back of the line. It may trade.
    this.drop(order)
    const { id, owner, side } = order
    return [
      cancelled(order, "replaced"),
      ...this.place({
        type: "new",
        id,
        owner,
        side,
        size,
        kind: "limit",
        price,
      }),
    ]
  }

  best(side: Side): number | null {
    return this.sides[side].best
  }

  /** Best price first. */
  depth(side: Side): Level[] {
    const { prices, levels } = this.sides[side]
    return prices.toReversed().map((price) => {
      const orders = [...levels.get(price)!.values()]
      return { price, orders, size: orders.reduce((sum, o) => sum + o.size, 0) }
    })
  }

  private place(order: NewOrder): BookEvent[] {
    const reason = this.refuse(order)
    if (reason) return [rejected(order.id, reason)]
    const events: BookEvent[] = []
    const left = this.match(order, events)
    if (left === 0) return events
    const { id, owner, side, price } = order
    if (order.kind === "limit" || order.kind === "post_only") {
      const resting = { id, owner, side, price: price!, size: left }
      this.sides[side].add(resting)
      this.orders.set(id, resting)
      events.push({ type: "accepted", id, side, price: price!, size: left })
    } else {
      events.push(cancelled({ id, size: left }, "nothing left at its price"))
    }
    return events
  }

  private refuse(order: NewOrder): string | null {
    if (!whole(order.size)) return "size must be a whole number above zero"
    if (order.kind === "market") {
      if (order.price !== null) return "a market order has no price"
    } else if (!whole(order.price)) {
      return "price must be a whole number of ticks above zero"
    }
    if (this.orders.has(order.id))
      return "an order with this id is already waiting"
    if (order.kind === "post_only" && this.crosses(order.side, order.price))
      return "it would trade at once"
    if (order.kind === "fok" && this.canFill(order) < order.size)
      return "it cannot be filled completely"
    return null
  }

  private crosses(side: Side, limit: number | null): boolean {
    const best = this.best(otherSide(side))
    return best !== null && reaches(side, limit, best)
  }

  /** Trade with the best price first, and the oldest order first at each price. */
  private match(order: NewOrder, events: BookEvent[]): number {
    let left = order.size
    const other = this.sides[otherSide(order.side)]
    while (left > 0 && this.crosses(order.side, order.price)) {
      const maker: Resting = other.levels
        .get(other.best!)!
        .values()
        .next().value!
      if (maker.owner === order.owner) {
        // Nobody may trade with themselves. The older order goes, the new one carries on.
        this.drop(maker)
        events.push(cancelled(maker, "it would trade with its own owner"))
        continue
      }
      const size = Math.min(left, maker.size)
      events.push({
        type: "traded",
        maker: maker.id,
        taker: order.id,
        taker_side: order.side,
        price: maker.price,
        size,
      })
      left -= size
      if (size === maker.size) this.drop(maker)
      else maker.size -= size
    }
    return left
  }

  /** How much could trade now. The owner's own orders do not count. */
  private canFill(order: NewOrder): number {
    let found = 0
    for (const level of this.depth(otherSide(order.side))) {
      if (!reaches(order.side, order.price, level.price)) break
      for (const maker of level.orders)
        if (maker.owner !== order.owner) found += maker.size
    }
    return found
  }

  private drop(order: Resting) {
    this.sides[order.side].remove(order)
    this.orders.delete(order.id)
  }
}

const reaches = (side: Side, limit: number | null, price: number) =>
  limit === null || (side === "buy" ? price <= limit : price >= limit)

const rejected = (id: string, reason: string): BookEvent => ({
  type: "rejected",
  id,
  reason,
})

const cancelled = (
  { id, size }: { id: string; size: number },
  reason: string
): BookEvent => ({ type: "cancelled", id, size, reason })

export interface Cost {
  filled: number
  /** Worse than the middle price, in hundredths of a percent. */
  basisPoints: number
}

/** What an order of this size would pay, without placing it. */
export function costOf(book: Book, side: Side, size: number): Cost | null {
  const bid = book.best("buy")
  const ask = book.best("sell")
  if (bid === null || ask === null) return null
  const middle = (bid + ask) / 2
  let filled = 0
  let paid = 0
  for (const level of book.depth(otherSide(side))) {
    const take = Math.min(size - filled, level.size)
    filled += take
    paid += take * level.price
  }
  const worse = Math.abs(paid / filled - middle)
  return { filled, basisPoints: (worse / middle) * 10_000 }
}
