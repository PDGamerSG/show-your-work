import { readFileSync } from "node:fs"
import { expect, it } from "vitest"
import { Book, costOf, type BookEvent, type Command } from "./order-book"
import { opening, VISITOR } from "./order-book-lesson"

const cases = JSON.parse(
  readFileSync("src/lib/order-book.cases.json", "utf8")
) as { steps: [Command, BookEvent[]][]; waiting: unknown[] }

it("does the same as the Python book, one command at a time", () => {
  const book = new Book()
  const seen = new Set<string>()
  for (const [command, events] of cases.steps) {
    expect(book.apply(command), JSON.stringify(command)).toEqual(events)
    events.forEach((event) => seen.add(event.type))
  }
  expect(seen.size).toBe(5)
  const waiting = (["buy", "sell"] as const).flatMap((side) =>
    book.depth(side).flatMap((level) => level.orders)
  )
  expect(waiting).toEqual(cases.waiting)
})

it("adds up each price from its queue", () => {
  const { book } = Book.after(opening)
  for (const level of book.depth("sell"))
    expect(level.size).toBe(level.orders.reduce((sum, o) => sum + o.size, 0))
})

it("charges a larger order more, and says when the book runs out", () => {
  const { book } = Book.after(opening)
  const small = costOf(book, "buy", 1)!
  const large = costOf(book, "buy", 60)!
  expect(large.basisPoints).toBeGreaterThan(small.basisPoints)
  expect(costOf(book, "buy", 100_000)!.filled).toBeLessThan(100_000)
  expect(book.orders.size).toBe(opening.length)
  expect(costOf(new Book(), "buy", 1)).toBeNull()
})

it("starts without any order from the visitor", () => {
  expect(opening.some((c) => c.type === "new" && c.owner === VISITOR)).toBe(
    false
  )
})
