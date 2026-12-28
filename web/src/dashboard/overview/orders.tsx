import { memo } from "react"
import { actionColour, VoteShape } from "@/components/marks"
import type { Book, Order } from "./board"
import { useNow, type Clock } from "./clock"
import { orderWords } from "./words"

const List = memo(function List({ orders }: { orders: Order[] | undefined }) {
  if (!orders)
    return (
      <p className="text-muted-foreground">
        None. Every position stays as it is.
      </p>
    )
  return (
    <ul className="grid gap-2">
      {orders.map((order) => {
        const { what, why } = orderWords(order)
        // To close a buy, the system sells. The shape shows the side of the position.
        const colour =
          order.kind === "open" ? actionColour(order.side) : "text-noview"
        return (
          <li
            key={order.currency + order.kind}
            className="grid grid-cols-[2.5rem_1fr] leading-5"
          >
            <span className="font-semibold">{order.currency}</span>
            <span>
              <span className="flex items-center gap-1.5 font-medium">
                <VoteShape
                  value={order.kind === "refused" ? 0 : order.side}
                  className={`size-3 ${colour}`}
                />
                {what}
              </span>
              <span className="text-sm text-muted-foreground">{why}</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
})

export function Orders({ book, clock }: { book: Book; clock: Clock }) {
  const { row } = useNow(clock)
  return (
    <div className="h-36 overflow-y-auto sm:h-44">
      {row === book.last ? (
        <p className="text-muted-foreground">
          The test ended here, so no order waits.
        </p>
      ) : (
        <List orders={book.orders.get(row)} />
      )}
    </div>
  )
}
