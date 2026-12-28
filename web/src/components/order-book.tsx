import { useId, useRef, useState, type FormEvent } from "react"
import { RealOrderBill, WorseFills } from "@/components/fills"
import { actionColour, VoteShape } from "@/components/marks"
import { Part, Section } from "@/components/section"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { plural } from "@/lib/format"
import {
  Book,
  costOf,
  type Command,
  type Kind,
  type Level,
  type Resting,
  type Side,
} from "@/lib/order-book"
import {
  KINDS,
  opening,
  othersMove,
  paid,
  showPrice,
  tell,
  TICKS,
  TRIES,
  VISITOR,
  type Form,
} from "@/lib/order-book-lesson"
import type { Period } from "@/lib/types"
import { cn } from "@/lib/utils"

const GUIDE =
  "https://github.com/PDGamerSG/trademaster/blob/main/docs/ORDER_BOOK.md"
const LARGEST = 1000

export function OrderBook({ period }: { period: Period }) {
  const top = useRef<HTMLDivElement>(null)
  // The commands are the whole truth. The book is worked out from them, so a step back is easy.
  const [commands, setCommands] = useState<Command[]>([])
  const [form, setForm] = useState<Form>(TRIES[0].form)
  const [ask, setAsk] = useState(TRIES[0].ask)
  const { book } = Book.after([...opening, ...commands])
  const act = (command: Command) => setCommands([...commands, command])
  const turn = commands.filter(
    (c) => c.type === "new" && c.owner !== VISITOR
  ).length

  return (
    <Section
      id="order-book"
      title="Who is on the other side of a trade?"
      intro={
        <p>
          Somebody has to sell what you buy. An order book is the list of people
          waiting to do that. Place an order and see who you trade with.
        </p>
      }
      notes={[
        ["Orders", "made up"],
        ["Price", "dollars for 1 euro"],
        ["Size 1", "100,000 euros"],
      ]}
    >
      <p className="max-w-[42rem]">
        <strong>These orders are made up.</strong> Our test does not use this
        book. It has one price a day and charges a fixed cost. Real currency
        trading has no single book either: banks match most of their customers’
        trades themselves.
      </p>
      <div
        ref={top}
        className="mt-6 grid scroll-mt-24 gap-x-10 gap-y-8 xl:grid-cols-[minmax(0,1fr)_20rem] xl:grid-rows-[auto_1fr]"
      >
        <Ladder book={book} />
        <OrderForm
          form={form}
          ask={ask}
          onChange={(next) => {
            setForm(next)
            setAsk("")
          }}
          onTry={(name) => {
            const found = TRIES.find((t) => t.name === name)
            if (!found) return
            // Every try starts from the same book, so its question has one answer.
            setCommands([])
            setForm(found.form)
            setAsk(found.ask)
          }}
          onPlace={() =>
            act({
              type: "new",
              id: `you-${commands.length + 1}`,
              owner: VISITOR,
              side: form.side,
              size: form.size,
              kind: form.kind,
              price: form.kind === "market" ? null : form.price,
            })
          }
        />
        <div className="xl:col-start-1 xl:row-start-2">
          <Story commands={commands} />
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => act(othersMove(book, turn))}
            >
              Let someone else act
            </Button>
            {[...book.orders.values()]
              .filter((order) => order.owner === VISITOR)
              .map((order) => (
                <Button
                  key={order.id}
                  variant="outline"
                  onClick={() => act({ type: "cancel", id: order.id })}
                >
                  Cancel my {order.side} of {order.size} at{" "}
                  {showPrice(order.price)}
                </Button>
              ))}
            {commands.length > 0 && (
              <>
                <Button
                  variant="ghost"
                  onClick={() => setCommands(commands.slice(0, -1))}
                >
                  Step back
                </Button>
                <Button variant="ghost" onClick={() => setCommands([])}>
                  Start again
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
      <Part title="The three rules">
        <ol className="max-w-[42rem] list-decimal space-y-1 pl-6">
          <li>The best price trades first.</li>
          <li>At the same price, whoever came first trades first.</li>
          <li>The order that was waiting sets the price.</li>
        </ol>
      </Part>
      <Part title="What would our real order pay?">
        <RealOrderBill
          period={period}
          book={book}
          onSend={(side, size) => {
            const sent: Form = { side, size, kind: "market", price: 11001 }
            setForm(sent)
            setAsk("")
            setCommands([
              {
                ...sent,
                type: "new",
                id: "you-1",
                owner: VISITOR,
                price: null,
              },
            ])
            top.current?.scrollIntoView()
          }}
        />
      </Part>
      <Part title="A larger order pays a worse price">
        <Prices book={book} />
      </Part>
      <Part title="How much worse could our fills get?">
        <WorseFills period={period} />
      </Part>
      <Part title="Try it with fake money">
        <p className="max-w-[42rem]">
          The practice exchange has three sections. Simulated: made-up prices
          for our nine currencies, to trade with fake money. Historical: the
          real daily prices our test used, with a link to what the system
          decided each day. Latest: live crypto prices, to watch only. Our
          system and its test never use those.
        </p>
        <a
          href="../exchange/"
          data-slot="button"
          className={cn(buttonVariants({ variant: "outline" }), "mt-4")}
        >
          Open the practice exchange
        </a>
      </Part>
      <Part title="What if millions of orders arrive?">
        <p className="max-w-[42rem]">
          Each currency gets its own book, so different books can run on
          different machines. One book cannot be shared out, because its orders
          must be matched one after another. On this page every visitor has a
          private copy. Our Python version also saves each order before matching
          it, and can rebuild the book after a crash.{" "}
          <a href={GUIDE}>How ours works, and how fast it is</a>
        </p>
      </Part>
    </Section>
  )
}

function Ladder({ book }: { book: Book }) {
  const sells = book.depth("sell")
  const buys = book.depth("buy")
  const widest = Math.max(1, ...[...sells, ...buys].map((l) => l.size))
  const gap =
    sells[0] && buys[0]
      ? `The gap: ${showPrice(buys[0].price)} to ${showPrice(sells[0].price)}`
      : "One side is empty"
  return (
    <Table className="table-fixed">
      <TableCaption className="caption-top pb-2 text-left">
        People waiting to trade. First in line is on the left.
      </TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20 pl-0">Price</TableHead>
          <TableHead className="w-14 text-right">Size</TableHead>
          <TableHead>Line</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sells.toReversed().map((level) => (
          <Rung key={level.price} side="sell" level={level} widest={widest} />
        ))}
        <TableRow>
          <TableCell
            colSpan={3}
            className="bg-muted py-2 text-center text-muted-foreground"
          >
            {gap}
          </TableCell>
        </TableRow>
        {buys.map((level) => (
          <Rung key={level.price} side="buy" level={level} widest={widest} />
        ))}
      </TableBody>
    </Table>
  )
}

function Rung({
  side,
  level,
  widest,
}: {
  side: Side
  level: Level
  widest: number
}) {
  return (
    <TableRow>
      <TableHead scope="row" className="py-2 pl-0 align-middle font-mono">
        {showPrice(level.price)}
      </TableHead>
      <TableCell className="py-2 text-right align-middle font-mono">
        {level.size}
      </TableCell>
      <TableCell className="py-2">
        <ol
          aria-label={`Waiting to ${side} at ${showPrice(level.price)}`}
          className="flex flex-wrap gap-1"
        >
          {level.orders.map((order) => (
            <Waiting key={order.id} order={order} share={order.size / widest} />
          ))}
        </ol>
      </TableCell>
    </TableRow>
  )
}

function Waiting({ order, share }: { order: Resting; share: number }) {
  const mine = order.owner === VISITOR
  return (
    <li
      style={{ width: `${share * 85}%` }}
      className={cn(
        "flex min-w-fit items-center gap-1 border-2 px-1.5 text-base whitespace-nowrap",
        mine
          ? "border-pen bg-pen font-bold text-background"
          : order.side === "buy"
            ? "border-for"
            : "border-against"
      )}
    >
      <VoteShape
        value={order.side === "buy" ? 1 : -1}
        className={cn(
          "size-3",
          !mine && actionColour(order.side === "buy" ? 1 : -1)
        )}
      />
      {order.owner} <span className="font-mono">{order.size}</span>
    </li>
  )
}

function OrderForm({
  form,
  ask,
  onChange,
  onTry,
  onPlace,
}: {
  form: Form
  ask: string
  onChange: (form: Form) => void
  onTry: (name: string) => void
  onPlace: () => void
}) {
  const id = useId()
  const badSize =
    !Number.isInteger(form.size) || form.size < 1 || form.size > LARGEST
  const badPrice =
    form.kind !== "market" && !(Number.isInteger(form.price) && form.price > 0)
  const tried = TRIES.find((t) => t.ask === ask)?.name
  const place = (event: FormEvent) => {
    event.preventDefault()
    if (!badSize && !badPrice) onPlace()
  }
  return (
    <form
      noValidate
      onSubmit={place}
      className="flex flex-col gap-4 xl:col-start-2 xl:row-span-2 xl:row-start-1"
    >
      <div>
        <p className="font-medium">Try one, or make your own</p>
        <ToggleGroup
          aria-label="Orders to try"
          variant="outline"
          value={tried ? [tried] : []}
          onValueChange={([name]) => onTry(name ?? tried ?? "")}
          className="mt-1.5 flex-wrap"
        >
          {TRIES.map(({ name }) => (
            <ToggleGroupItem key={name} value={name}>
              {name}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <p aria-live="polite" className="mt-2 min-h-14">
          {ask}
        </p>
      </div>
      <ToggleGroup
        aria-label="Buy or sell"
        variant="outline"
        value={[form.side]}
        onValueChange={([side]) =>
          side && onChange({ ...form, side: side as Side })
        }
      >
        <ToggleGroupItem value="buy">
          <VoteShape value={1} /> Buy
        </ToggleGroupItem>
        <ToggleGroupItem value="sell">
          <VoteShape value={-1} /> Sell
        </ToggleGroupItem>
      </ToggleGroup>
      <div>
        <ToggleGroup
          aria-label="Kind of order"
          aria-describedby={`${id}-kind`}
          variant="outline"
          value={[form.kind]}
          onValueChange={([kind]) =>
            kind && onChange({ ...form, kind: kind as Kind })
          }
          className="flex-wrap"
        >
          {KINDS.map(({ kind, name }) => (
            <ToggleGroupItem key={kind} value={kind}>
              {name}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <p id={`${id}-kind`} className="mt-2 min-h-14 text-muted-foreground">
          {KINDS.find((k) => k.kind === form.kind)?.means}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field data-invalid={badSize || undefined}>
          <FieldLabel htmlFor={`${id}-size`}>Size</FieldLabel>
          <Input
            id={`${id}-size`}
            type="number"
            inputMode="numeric"
            min={1}
            max={LARGEST}
            value={Number.isNaN(form.size) ? "" : form.size}
            aria-invalid={badSize || undefined}
            onChange={(e) =>
              onChange({ ...form, size: e.target.valueAsNumber })
            }
          />
          {badSize && (
            <FieldError>A whole number from 1 to {LARGEST}.</FieldError>
          )}
        </Field>
        <Field
          data-invalid={badPrice || undefined}
          data-disabled={form.kind === "market" || undefined}
        >
          <FieldLabel htmlFor={`${id}-price`}>Price</FieldLabel>
          <PriceInput
            // A new order to try brings its own price.
            key={tried ?? "own"}
            id={`${id}-price`}
            ticks={form.price}
            disabled={form.kind === "market"}
            invalid={badPrice}
            onChange={(price) => onChange({ ...form, price })}
          />
          {badPrice && <FieldError>For example 1.1001.</FieldError>}
          {form.kind === "market" && (
            <FieldDescription>Any price.</FieldDescription>
          )}
        </Field>
      </div>
      <Button type="submit" disabled={badSize || badPrice}>
        Place my order
      </Button>
    </form>
  )
}

/** Keeps what was typed, and reports it in whole ticks. */
function PriceInput({
  id,
  ticks,
  disabled,
  invalid,
  onChange,
}: {
  id: string
  ticks: number
  disabled: boolean
  invalid: boolean
  onChange: (ticks: number) => void
}) {
  const [text, setText] = useState(showPrice(ticks))
  return (
    <Input
      id={id}
      type="number"
      inputMode="decimal"
      step={1 / TICKS}
      min={1 / TICKS}
      value={text}
      disabled={disabled}
      aria-invalid={invalid || undefined}
      onChange={(event) => {
        setText(event.target.value)
        onChange(Math.round(event.target.valueAsNumber * TICKS))
      }}
    />
  )
}

/** What the last command did, in words, and what came before it. */
function Story({ commands }: { commands: Command[] }) {
  if (commands.length === 0)
    return (
      <p
        role="status"
        data-story=""
        className="min-h-28 border-t border-foreground/30 pt-3"
      >
        Nothing has happened yet. Place an order to see who trades.
      </p>
    )
  const owners = new Map(
    [...opening, ...commands].flatMap((c) =>
      c.type === "new" ? [[c.id, c.owner] as const] : []
    )
  )
  const last = commands[commands.length - 1]
  const { book: before } = Book.after([...opening, ...commands.slice(0, -1)])
  const { book, events } = Book.after([...opening, ...commands])
  const happened = events[events.length - 1]
  const mine = last.type === "new" && last.owner === VISITOR
  const bill = mine ? paid(happened, before) : null
  return (
    <div
      role="status"
      data-story=""
      className="min-h-28 border-t border-foreground/30 pt-3"
    >
      <p className="text-muted-foreground">
        Step {commands.length}.{" "}
        {mine
          ? "Your order"
          : last.type === "cancel"
            ? "Your request"
            : "Another trader"}
      </p>
      <ol className="mt-1">
        {happened.map((event, i) => (
          <li key={i}>{tell(event, (id) => owners.get(id) ?? id, book)}</li>
        ))}
      </ol>
      {bill && (
        <p className="mt-2">
          <strong>
            On average you{" "}
            {last.type === "new" && last.side === "buy" ? "paid" : "got"}{" "}
            {(bill.average / TICKS).toFixed(5)} for {bill.size}.
          </strong>{" "}
          That is {bill.basisPoints.toFixed(1)} hundredths of a percent worse
          than the middle price.
        </p>
      )}
    </div>
  )
}

const SIZES = [3, 15, 30, 60]

function Prices({ book }: { book: Book }) {
  const rows = SIZES.map((size) => ({ size, cost: costOf(book, "buy", size) }))
  return (
    <div className="max-w-2xl">
      <p>
        Our test charges 2 to 5 hundredths of a percent for each order, however
        large it is. Before 2010 it charges twice that.
      </p>
      <Table className="mt-3">
        <TableCaption>
          For the book as it stands above. A real book has other sizes and
          prices, so this does not show that our charge is right.
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-0">Buy at once</TableHead>
            <TableHead className="text-right">
              Cost, hundredths of a percent
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ size, cost }) => (
            <TableRow key={size}>
              <TableHead scope="row" className="pl-0 font-normal">
                Size {size}
              </TableHead>
              <TableCell className="py-2 text-right font-mono">
                {!cost
                  ? "no price"
                  : cost.filled < size
                    ? `only ${plural(cost.filled, "lot")} for sale`
                    : cost.basisPoints.toFixed(2)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
