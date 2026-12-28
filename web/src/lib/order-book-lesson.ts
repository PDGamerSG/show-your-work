/** The made-up book the page opens with, what the others do, and how an event reads aloud. */

import {
  Book,
  otherSide,
  type BookEvent,
  type Command,
  type Kind,
  type NewOrder,
  type Side,
} from "./order-book"

export const VISITOR = "You"

/** One tick is $0.0001, so 11001 is $1.1001. One lot is 100,000 euros. */
export const TICKS = 10_000
export const showPrice = (ticks: number) => (ticks / TICKS).toFixed(4)

const waits = (
  owner: string,
  side: Side,
  size: number,
  price: number
): NewOrder => ({
  type: "new",
  id: owner,
  owner,
  side,
  size,
  kind: "limit",
  price,
})

export const opening: Command[] = [
  waits("Ana", "sell", 5, 11001),
  waits("Ben", "sell", 10, 11001),
  waits("Esha", "sell", 12, 11002),
  waits("Finn", "sell", 20, 11002),
  waits("Gita", "sell", 40, 11003),
  waits("Cara", "buy", 8, 11000),
  waits("Dev", "buy", 6, 11000),
  waits("Hugo", "buy", 15, 10999),
  waits("Isha", "buy", 30, 10998),
]

export interface Form {
  side: Side
  kind: Kind
  size: number
  price: number
}

export const KINDS: { kind: Kind; name: string; means: string }[] = [
  {
    kind: "limit",
    name: "Limit",
    means: "Trades up to your price. What is left waits in line.",
  },
  {
    kind: "market",
    name: "Market",
    means: "Trades now, at whatever price is there.",
  },
  {
    kind: "ioc",
    name: "Now or cancel",
    means:
      "Trades what it can up to your price. The rest is cancelled. Traders call it IOC.",
  },
  {
    kind: "fok",
    name: "All or nothing",
    means:
      "Trades the whole size now, up to your price, or does nothing. Traders call it FOK.",
  },
  {
    kind: "post_only",
    name: "Only wait",
    means:
      "Joins the line. Refused if it would trade at once. Traders call it post-only.",
  },
]

export const TRIES: { name: string; ask: string; form: Form }[] = [
  {
    name: "Buy a little",
    ask: "Ana and Ben sell at the same price. Who do you trade with?",
    form: { side: "buy", kind: "market", size: 3, price: 11001 },
  },
  {
    name: "Buy a lot",
    ask: "The best price has 15. What happens to the other 15?",
    form: { side: "buy", kind: "market", size: 30, price: 11001 },
  },
  {
    name: "Wait in line",
    ask: "Cara and Dev already wait at this price. Where do you stand?",
    form: { side: "buy", kind: "limit", size: 4, price: 11000 },
  },
  {
    name: "Ask for too much",
    ask: "You want 20 at 1.1001 or better. Only 15 are there.",
    form: { side: "buy", kind: "fok", size: 20, price: 11001 },
  },
]

/** What the other traders do next. The same every time, so a lesson can be repeated. */
export function othersMove(book: Book, turn: number): Command {
  const id = `other-${turn}`
  const names = ["Jaya", "Kabir", "Lena", "Mohan"]
  const owner = names[turn % names.length]
  const side: Side = turn % 2 === 0 ? "sell" : "buy"
  const market = (size: number): Command => ({
    type: "new",
    id,
    owner,
    side,
    size,
    kind: "market",
    price: null,
  })
  // Two trades, then two orders that wait, so the book never dries up.
  if (turn % 4 < 2 && book.best(otherSide(side)) !== null) return market(9)
  const own = book.best(side)
  const price = own ?? (side === "buy" ? 11000 : 11001)
  return { ...waits(owner, side, 12, price), id }
}

const PLACES = ["first", "second", "third", "fourth", "fifth", "sixth"]

const REFUSED: Record<string, string> = {
  "it would trade at once":
    "It would trade at once, and you asked only to wait.",
  "it cannot be filled completely":
    "There is not enough at your price, and you asked for all or nothing.",
}

const ENDED: Record<string, (owner: string, size: number) => string> = {
  "nothing left at its price": (owner, size) =>
    `${size} found nobody at that price, and ${owner === VISITOR ? "your" : "this"} order does not wait. They are cancelled.`,
  "it would trade with its own owner": (_, size) =>
    `Your older order for ${size} is cancelled. Nobody may trade with themselves.`,
  "asked to": (owner, size) =>
    `${owner} cancel${owner === VISITOR ? "" : "s"} the ${size} still waiting.`,
}

/** One event as a sentence. `book` is the book after the whole command. */
export function tell(
  event: BookEvent,
  owner: (id: string) => string,
  book: Book
): string {
  switch (event.type) {
    case "traded": {
      const taker = owner(event.taker)
      const buys = event.taker_side === "buy"
      const verb = `${buys ? "buy" : "sell"}${taker === VISITOR ? "" : "s"}`
      const maker = owner(event.maker)
      return `${taker} ${verb} ${event.size} ${buys ? "from" : "to"} ${maker === VISITOR ? "you" : maker} at ${showPrice(event.price)}.`
    }
    case "accepted": {
      const line =
        book.depth(event.side).find((l) => l.price === event.price)?.orders ??
        []
      const place = line.findIndex((o) => o.id === event.id)
      const ahead = line.slice(0, place).reduce((sum, o) => sum + o.size, 0)
      const who = owner(event.id)
      const start = `${who} wait${who === VISITOR ? "" : "s"} to ${event.side} ${event.size} at ${showPrice(event.price)}`
      if (place < 0) return `${start}.`
      if (place === 0) return `${start}, first in line.`
      return `${start}, ${PLACES[place] ?? `number ${place + 1}`} in line with ${ahead} ahead.`
    }
    case "cancelled":
      return (
        ENDED[event.reason]?.(owner(event.id), event.size) ??
        `${event.size} are cancelled.`
      )
    case "rejected":
      return `Refused. ${REFUSED[event.reason] ?? `The reason: ${event.reason}.`}`
    case "reduced":
      return `Now ${event.size}, in the same place in line.`
  }
}

/** The average price of everything the visitor's last order traded, against the middle before it. */
export function paid(
  events: BookEvent[],
  before: Book
): { size: number; average: number; basisPoints: number } | null {
  const trades = events.filter((e) => e.type === "traded")
  const bid = before.best("buy")
  const ask = before.best("sell")
  if (trades.length === 0 || bid === null || ask === null) return null
  const size = trades.reduce((sum, t) => sum + t.size, 0)
  const average = trades.reduce((sum, t) => sum + t.size * t.price, 0) / size
  const middle = (bid + ask) / 2
  return {
    size,
    average,
    basisPoints: (Math.abs(average - middle) / middle) * 10_000,
  }
}
