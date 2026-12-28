import { useState } from "react"
import { PERIOD_NAMES } from "@/components/footer"
import { Await } from "@/components/states"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { load } from "@/lib/data"
import { cents, count, date, money, signedPercent } from "@/lib/format"
import { costOf, type Book, type Side } from "@/lib/order-book"
import type { Period, WorseFills as Fills } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"

const ECB =
  "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html"
const NOTE =
  "https://github.com/PDGamerSG/show-your-work/blob/main/docs/research/fills.md"
const LOT = 100_000

const inPeriod = (period: Period) =>
  period === "final" ? "in the final test" : "in practice"

/** One order the engine filled, beside what the made-up book would charge for it. */
export function RealOrderBill({
  period,
  book,
  onSend,
}: {
  period: Period
  book: Book
  onSend: (side: Side, size: number) => void
}) {
  const data = useData(`real-order/${period}`, () => load.realOrder(period))
  return (
    <Await from={data} what="the real order" height={[518, 321]}>
      {(order) => {
        const side: Side = order.side === "BUY" ? "buy" : "sell"
        const size = Math.ceil(order.euros / LOT)
        const cost = costOf(book, side, size)
        const enough = cost !== null && cost.filled === size
        return (
          <div className="max-w-[42rem]">
            <p>
              On {date(order.filled)} the system{" "}
              {side === "buy" ? "bought" : "sold"} {count(order.euros)} euros,
              worth {money(order.dollars)}. No euro order {inPeriod(period)} was
              larger. Rounded up, it is size {size} here.
            </p>
            <dl className="mt-4 grid grid-cols-2 divide-x divide-border border-y border-border py-3 [&>*+*]:pl-5">
              <Bill
                name="Our test charged"
                dollars={cents(order.charge)}
                note={`${order.charge_bp} hundredths of a percent, at any size`}
              />
              <Bill
                name="The made-up book above"
                dollars={
                  enough
                    ? cents((order.dollars * cost.basisPoints) / 10_000)
                    : "cannot fill it"
                }
                note={
                  enough
                    ? `${cost.basisPoints.toFixed(2)} hundredths of a percent, for this size`
                    : "too few people are waiting"
                }
              />
            </dl>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => onSend(side, size)}
            >
              Send it into a fresh book
            </Button>
            <p className="mt-4">
              <strong>This does not show that our charge is fair.</strong> We
              made the book up. Our test fills every order at the European
              Central Bank’s one rate a day. That rate has no line and no size,
              so it cannot show that a larger order pays more. The bank{" "}
              <a href={ECB}>strongly discourages</a> trading on it.
            </p>
          </div>
        )
      }}
    </Await>
  )
}

function Bill({
  name,
  dollars,
  note,
}: {
  name: string
  dollars: string
  note: string
}) {
  return (
    <div className="flex flex-col">
      <dt className="text-base">{name}</dt>
      <dd className="mt-1">
        <span className="block text-xl font-semibold">{dollars}</span>
        <span className="block text-sm text-muted-foreground">{note}</span>
      </dd>
    </div>
  )
}

export function WorseFills({ period }: { period: Period }) {
  const data = useData(`worse-fills/${period}`, () => load.worseFills(period))
  return (
    <Await from={data} what="the worse fills" height={[570, 377]}>
      {(fills) => <PickWorse fills={fills} period={period} />}
    </Await>
  )
}

function PickWorse({ fills, period }: { fills: Fills; period: Period }) {
  const { rows, gone_at: gone } = fills
  const [extra, setExtra] = useState(5)
  const row = rows[extra]
  const last = rows.length - 1
  const values = rows.map((r) => r.total_return)
  const top = Math.max(0, ...values)
  const span = top - Math.min(0, ...values) || 1
  const part = (value: number) => `${(value / span) * 100}%`
  return (
    <div className="max-w-3xl">
      <p className="max-w-[42rem]">
        Nobody can count on the bank’s rate. Make every order a little worse, on
        top of the {fills.charged.toFixed(1)} hundredths of a percent that we
        already charge on average.
      </p>
      <p
        role="status"
        className="mt-4 flex flex-wrap items-baseline justify-between gap-x-6"
      >
        <span>
          {extra === 0
            ? "As published"
            : `Every order ${extra} hundredths of a percent worse`}
        </span>
        <strong className="text-2xl">{signedPercent(row.total_return)}</strong>
      </p>
      <div className="mt-3 px-3">
        <div aria-hidden="true" className="relative h-28">
          <span
            className="absolute inset-x-0 h-px bg-rule"
            style={{ top: part(top) }}
          />
          {rows.map((r) => (
            <span
              key={r.extra}
              className={cn(
                "absolute w-[3%] -translate-x-1/2",
                r.total_return > 0 ? "bg-for" : "bg-against",
                r.extra !== extra && "opacity-45"
              )}
              style={{
                left: `${(r.extra / last) * 100}%`,
                top: part(top - Math.max(0, r.total_return)),
                height: part(Math.abs(r.total_return)),
              }}
            />
          ))}
        </div>
        <Slider
          label="How much worse, in hundredths of a percent"
          valueText={`${extra} worse, ${signedPercent(row.total_return)}`}
          min={0}
          max={last}
          value={extra}
          onValueChange={setExtra}
        />
      </div>
      <p className="mt-3 max-w-[42rem]">
        {gone !== null ? (
          <strong>
            {PERIOD_NAMES[period]}: the profit is gone when every order is{" "}
            {gone} worse.
          </strong>
        ) : (
          <strong>
            {values[0] > 0
              ? "The profit lasts to the end of this scale."
              : "This period lost money before any of this."}
          </strong>
        )}{" "}
        At one large bank in 2012, private customers paid about 19 to trade
        euros. <a href={NOTE}>What real orders cost</a>
      </p>
      <p className="mt-2 max-w-[42rem] text-sm text-muted-foreground">
        Looked at after the result. Each step trades the whole period again, so
        the line is not smooth. Real fills are worst on the worst days, not
        equally bad every day.
      </p>
    </div>
  )
}
