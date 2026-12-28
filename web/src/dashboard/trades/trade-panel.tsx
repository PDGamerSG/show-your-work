import { Dialog } from "@base-ui/react/dialog"
import { useEffect, type ReactNode } from "react"
import { actionColour, VoteShape } from "@/components/marks"
import { Button } from "@/components/ui/button"
import { CURRENCY_NAMES, FACTORS, voteWord } from "@/lib/day"
import {
  cents,
  count,
  date,
  money,
  percent,
  plural,
  signedPercent,
} from "@/lib/format"
import type { Period } from "@/lib/types"
import { dayHash } from "@/lib/use-day-link"
import { hrefOf } from "../route"
import type { Book, Trade } from "./data"
import { exitName } from "./filters"
import { PriceChart } from "./price-chart"
import { rowId } from "./trade-table"
import { useWide } from "./use-wide"
import { gainColour, multiple, quote } from "./words"

interface Props {
  trade: Trade
  book: Book
  period: Period
  /** The matching trades, in the order of the table. */
  trades: Trade[]
  change: (changes: Record<string, string | null>) => void
}

/** Beside the table on a wide screen. Over the page on a small one. */
export function TradePanel(props: Props) {
  const wide = useWide()
  const { trade, change } = props
  const close = () => change({ trade: null })
  const title = `${trade.side > 0 ? "Buy" : "Sell"} ${CURRENCY_NAMES[trade.currency]}`
  // The dialog on a small screen has its own Escape key.
  useEffect(() => {
    if (!wide) return
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      change({ trade: null })
      document.getElementById(rowId(trade.id))?.focus()
    }
    window.addEventListener("keydown", escape)
    return () => window.removeEventListener("keydown", escape)
  })
  if (wide)
    return (
      <section aria-label={`Trade ${trade.id}: ${title}`}>
        <Head
          {...props}
          title={<h2 className="text-lg leading-6">{title}</h2>}
          close={() => {
            close()
            document.getElementById(rowId(trade.id))?.focus()
          }}
        />
        <Body {...props} />
      </section>
    )
  return (
    <Dialog.Root open onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/60 max-md:hidden" />
        <Dialog.Popup
          finalFocus={() => document.getElementById(rowId(trade.id))}
          className="panel fixed inset-0 z-50 overflow-y-auto overscroll-contain rounded-none! border-0! outline-none md:left-auto md:w-[30rem] md:border-l!"
        >
          <Head
            {...props}
            title={
              <Dialog.Title className="text-lg leading-6">{title}</Dialog.Title>
            }
            close={close}
          />
          <Body {...props} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Head({
  trade,
  trades,
  change,
  close,
  title,
}: Props & { title: ReactNode; close: () => void }) {
  const at = trades.indexOf(trade)
  const step = (by: number) => ({
    disabled: at < 0 || !trades[at + by],
    // Without a page, the table turns to the page of the open trade.
    onClick: () => change({ trade: String(trades[at + by].id), page: null }),
  })
  return (
    <div className="sticky top-0 z-10 border-b border-border bg-panel px-4 py-2 roomy:static">
      <div className="flex items-center gap-2">
        <p className="mr-auto text-sm leading-5 text-muted-foreground">
          {at < 0
            ? "Outside your filters"
            : `${count(at + 1)} of ${count(trades.length)} in this order`}
        </p>
        <Button variant="outline" className="px-3 roomy:min-h-9" {...step(-1)}>
          Previous
        </Button>
        <Button variant="outline" className="px-3 roomy:min-h-9" {...step(1)}>
          Next
        </Button>
        <Button variant="ghost" className="px-3 roomy:min-h-9" onClick={close}>
          Close
        </Button>
      </div>
      <div
        aria-live="polite"
        className="mt-1 flex items-start justify-between gap-4"
      >
        <div>
          <div className="flex items-center gap-2">
            <VoteShape
              value={trade.side}
              className={actionColour(trade.side)}
            />
            {title}
          </div>
          <p className="text-sm leading-5 text-muted-foreground">
            {date(trade.opened)} to {date(trade.closed)},{" "}
            {plural(trade.days, "day")}
          </p>
        </div>
        <div className="text-right">
          <p
            className={`text-lg leading-6 font-semibold ${gainColour(trade.net) ?? ""}`}
          >
            {signedCents(trade.net)}
          </p>
          <p className="text-sm leading-5 whitespace-nowrap text-muted-foreground">
            {multiple(trade.multiple)} planned loss
          </p>
        </div>
      </div>
    </div>
  )
}

const signedCents = (x: number) => (x > 0 ? "+" : "") + cents(x)

function Body({ trade, book, period }: Props) {
  return (
    <div className="space-y-4 px-4 py-3">
      <PriceChart trade={trade} book={book} />
      <Bill trade={trade} charge={book.holdingCharge} />
      <Votes trade={trade} />
      <p className="leading-6">
        <span className="marker">{trade.reason}</span>
      </p>
      <Facts trade={trade} />
      <p className="flex flex-col items-start gap-1 text-base">
        <a href={hrefOf("overview", period, { day: trade.decided })}>
          See {date(trade.decided)}, the day of the votes, in the overview
        </a>
        <a
          href={dayHash(period, {
            date: trade.decided,
            currency: trade.currency,
          })}
        >
          See the full decision
        </a>
      </p>
    </div>
  )
}

/** The three parts add up to the net, to the cent. */
function Bill({ trade, charge }: { trade: Trade; charge: number }) {
  const lines: [string, number][] = [
    ["Price gain", trade.price],
    [`Interest, after a ${charge}% yearly holding charge`, trade.interest],
    ["Cost of the orders", -trade.costs],
  ]
  return (
    <table className="w-full text-base">
      <caption className="pb-1 text-left font-semibold">The bill</caption>
      <tbody>
        {lines.map(([name, amount]) => (
          <tr key={name} className="border-t border-border">
            <th scope="row" className="py-1 pr-3 text-left font-normal">
              {name}
            </th>
            <td className="py-1 text-right whitespace-nowrap">
              {signedCents(amount)}
            </td>
          </tr>
        ))}
        <tr className="border-t border-foreground/50 font-semibold">
          <th scope="row" className="py-1 pr-3 text-left">
            Net, {signedPercent(trade.share, 2)} of the balance
          </th>
          <td
            className={`py-1 text-right whitespace-nowrap ${gainColour(trade.net) ?? ""}`}
          >
            {signedCents(trade.net)}
          </td>
        </tr>
      </tbody>
    </table>
  )
}

function Votes({ trade }: { trade: Trade }) {
  return (
    <div>
      <h3 className="text-base">Votes on {date(trade.decided)}</h3>
      <ul className="mt-1 grid gap-1 border-y border-border py-2 sm:grid-cols-5">
        {FACTORS.map(({ id, name }, i) => {
          const vote = trade.votes[i]
          return (
            <li
              key={id}
              className="text-sm leading-5 max-sm:grid max-sm:grid-cols-3"
            >
              <span className="text-muted-foreground">{name}</span>
              <span
                className={`flex items-center gap-1 font-semibold ${actionColour(vote)}`}
              >
                <VoteShape value={vote} className="size-3" />
                {voteWord(vote)}
              </span>
              <span>
                {vote === 0
                  ? ""
                  : vote === trade.side
                    ? "Backed it"
                    : "Against"}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Facts({ trade }: { trade: Trade }) {
  const facts: [string, string][] = [
    ["Opened at", quote(trade.entry)],
    ["Closed at", quote(trade.exit)],
    ["Stop", quote(trade.stop)],
    ["Closed by", exitName(trade.exitReason)],
    [
      "Size at opening",
      `${money(trade.units * trade.entry)}, ${percent(trade.size)} of the balance`,
    ],
    ["Units", `${count(trade.units)} ${trade.currency}`],
    [
      "Planned loss",
      `${money(trade.planned)}, ${percent(trade.planned / trade.balance, 2)}`,
    ],
    [
      "Half size",
      trade.halved
        ? `Halved on ${date(trade.halved)}`
        : trade.halfSize
          ? "Opened at half size"
          : "No",
    ],
    ["Worst point", multiple(trade.worst)],
    ["Best point", multiple(trade.best)],
  ]
  return (
    <div>
      <dl className="grid grid-cols-2 gap-x-6 border-b border-border">
        {facts.map(([name, value]) => (
          <div key={name} className="border-t border-border py-1.5">
            <dt className="text-sm leading-5 text-muted-foreground">{name}</dt>
            <dd className="text-base leading-5">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-sm leading-5 text-muted-foreground">
        The best and worst points use one price a day, in multiples of the
        planned loss, before interest and costs. Within a day the price may have
        gone further.
      </p>
    </div>
  )
}
