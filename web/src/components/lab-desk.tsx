import { useEffect, useState } from "react"
import { useReducedMotion } from "motion/react"
import {
  actionColour,
  actionValue,
  PassMark,
  VoteShape,
} from "@/components/marks"
import { Part, Section } from "@/components/section"
import { Await } from "@/components/states"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { CURRENCY_NAMES } from "@/lib/day"
import { count, date, signedPercent } from "@/lib/format"
import {
  ask,
  deskTitle,
  exitsSentence,
  loadDesk,
  loopSentence,
  luckSentence,
  missedSentences,
  realSentences,
  resultSentences,
  stoppedBy,
  withFault,
  type Answer,
  type DeskFile,
  type ExampleOrder,
  type Ticket,
  type Verdict,
} from "@/lib/lab-desk"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"

export function Desk() {
  const data = useData("lab/desk", loadDesk)
  const d = data.status === "ready" ? data.data : null
  return (
    <Section
      id="desk"
      lines={[3, 2]}
      title={d ? deskTitle(d) : "A desk that checks every order"}
      intro={
        <>
          <p>
            <strong>This is a simulation.</strong> It has no broker, no account
            and no network, so nothing here can place a real order.
          </p>
          <p className="mt-3">
            The <a href="#drills">drills</a> find a fault afterwards, in the
            books. This desk reads an order before it goes out, and the first
            check that fails stops it.
          </p>
        </>
      }
      notes={
        d
          ? [
              ["Checks", count(d.checks.length)],
              ["Kinds of fault", count(d.faults.length)],
              ["Looked at after the result", "Yes"],
            ]
          : []
      }
    >
      <Await from={data} what="the order desk" height={[5795, 2863]}>
        {(file) => (
          <>
            <Try d={file} />
            <Part title="The orders we really made">
              {realSentences(file).map((text) => (
                <p key={text} className="mt-3 max-w-[42rem] first:mt-0">
                  {text}
                </p>
              ))}
            </Part>
            <Part title="The faults we planted">
              <Faults d={file} />
            </Part>
          </>
        )}
      </Await>
    </Section>
  )
}

const NO_FAULT = "none"
const STEP_MS = 160
const PICK =
  "h-auto min-h-11 w-full justify-start px-3 py-2 text-left leading-5 whitespace-normal motion-reduce:transition-none"

function Try({ d }: { d: DeskFile }) {
  const still = useReducedMotion()
  const [name, setName] = useState(d.orders[0].name)
  const [picked, setPicked] = useState(NO_FAULT)
  // How many checks have run. Null until the order is sent.
  const [ran, setRan] = useState<number | null>(null)
  const order = d.orders.find((o) => o.name === name) ?? d.orders[0]
  const fault = picked in order.faults ? picked : null
  const { ticket, desk, changed } = withFault(order, fault)
  const answer = ask(ticket, desk, d.limits)
  const done = ran !== null && ran >= answer.steps.length

  useEffect(() => {
    if (ran === null || done) return
    const timer = setTimeout(() => setRan(ran + 1), STEP_MS)
    return () => clearTimeout(timer)
  }, [ran, done])

  function pickOrder(next: string) {
    setName(next)
    setRan(null)
  }

  function pickFault(next: string) {
    setPicked(next)
    setRan(null)
  }

  return (
    <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
      <div className="min-w-0">
        <p id="desk-order" className="font-bold">
          Pick a real order
        </p>
        <ToggleGroup
          variant="outline"
          aria-labelledby="desk-order"
          value={[order.name]}
          onValueChange={([value]) => value && pickOrder(value)}
          className="mt-2 grid w-full sm:grid-cols-2"
        >
          {d.orders.map((o) => (
            <ToggleGroupItem key={o.name} value={o.name} className={PICK}>
              {o.name}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <p id="desk-fault" className="mt-6 font-bold">
          Pick a fault to put in it
        </p>
        <ToggleGroup
          variant="outline"
          aria-labelledby="desk-fault"
          value={[fault ?? NO_FAULT]}
          onValueChange={([value]) => value && pickFault(value)}
          className="mt-2 grid w-full grid-cols-2"
        >
          <ToggleGroupItem value={NO_FAULT} className={PICK}>
            No fault
          </ToggleGroupItem>
          {d.faults.map((f) => (
            <ToggleGroupItem
              key={f.id}
              value={f.id}
              disabled={!(f.id in order.faults)}
              className={PICK}
            >
              {f.name}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <p className="mt-2 text-sm leading-5 text-muted-foreground">
          A fault that does not fit this order cannot be picked.
        </p>
      </div>

      <div className="min-w-0">
        <TicketFacts order={order} ticket={ticket} changed={changed} />
        <p className="mt-3 min-h-14">
          {d.faults.find((f) => f.id === fault)?.what ??
            "This is the order as the system made it."}
        </p>
        <Button
          className="mt-3 w-full sm:w-auto"
          onClick={() => setRan(still ? answer.steps.length : 0)}
        >
          Send to the desk
        </Button>
        <p role="status" className="mt-4 min-h-46 sm:min-h-26">
          {done && <Result lines={resultSentences(d, answer, fault)} />}
        </p>
        <Checks d={d} answer={answer} ran={ran} />
      </div>
    </div>
  )
}

function Result({ lines: [first, ...rest] }: { lines: string[] }) {
  return (
    <>
      <strong>{first}</strong>
      {rest.map((line) => ` ${line}`)}
    </>
  )
}

const PURPOSE = {
  open: "New position",
  close: "Close",
  resize: "Cut to half",
}

/** Magenta marks what the visitor's fault changed. The word says it too. */
function TicketFacts({
  order,
  ticket,
  changed,
}: {
  order: ExampleOrder
  ticket: Ticket
  changed: string[]
}) {
  const side = actionValue(ticket.side)
  const facts: [key: keyof Ticket, label: string, value: React.ReactNode][] = [
    [
      "kind",
      "Order",
      PURPOSE[changed.includes("kind") ? ticket.kind : order.order],
    ],
    [
      "side",
      "Side",
      <span
        key="side"
        className={cn("flex items-center gap-1.5", actionColour(side))}
      >
        <VoteShape value={side} />
        {ticket.side}
      </span>,
    ],
    ["currency", "Currency", CURRENCY_NAMES[ticket.currency]],
    ["units", "Units", count(ticket.units)],
    [
      "price",
      "Price",
      ticket.price === null
        ? "None"
        : `$${ticket.price.toLocaleString("en-US", { maximumSignificantDigits: 5 })}`,
    ],
    ["decided", "Decided", date(ticket.decided)],
  ]
  return (
    <dl
      aria-label="The order"
      className="grid grid-cols-2 gap-x-6 gap-y-3 border-y border-border py-4 sm:grid-cols-3"
    >
      {facts.map(([key, label, value]) => {
        const yours = changed.includes(key)
        return (
          <div key={key}>
            <dt
              className={cn(
                "text-sm leading-5 text-muted-foreground",
                yours && "text-pen"
              )}
            >
              {label}
              {yours && ", changed"}
            </dt>
            <dd className="font-medium">{value}</dd>
          </div>
        )
      })}
    </dl>
  )
}

const WORDS: Record<Verdict, string> = {
  pass: "Passed",
  stop: "Stopped",
  let: "Let through",
}

function Checks({
  d,
  answer,
  ran,
}: {
  d: DeskFile
  answer: Answer
  ran: number | null
}) {
  const done = ran !== null && ran >= answer.steps.length
  return (
    <ol
      aria-label="The checks, in order"
      className="mt-2 border-t border-border"
    >
      {d.checks.map((check, i) => {
        const step = answer.steps[i]
        const shown = ran !== null && i < ran && step
        return (
          <li
            key={check.id}
            className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 border-b border-border py-2"
          >
            <span className="mt-0.5">
              {shown && (
                <PassMark
                  passed={
                    step.verdict === "let" ? null : step.verdict === "pass"
                  }
                />
              )}
            </span>
            <div>
              <p className="flex justify-between gap-3 leading-6">
                <span className={cn(shown && "font-bold")}>
                  {i + 1}. {check.name}
                </span>
                <span className="shrink-0 text-muted-foreground">
                  {shown ? WORDS[step.verdict] : done ? "Not reached" : ""}
                </span>
              </p>
              {/* The reason keeps its room before its turn, so nothing below it jumps. */}
              {step && (
                <p
                  className={cn(
                    "text-sm leading-5 text-muted-foreground",
                    !shown && "invisible"
                  )}
                >
                  {step.reason}
                </p>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

const FIA =
  "https://fia.org/sites/default/files/2024-07/FIA_WP_AUTOMATED%20TRADING%20RISK%20CONTROLS_FINAL_0.pdf"

function Faults({ d }: { d: DeskFile }) {
  const loop = loopSentence(d)
  return (
    <>
      <p className="max-w-[42rem]">
        We put each fault into {count(d.faults[0].planted)} real orders, drawn
        at random. {missedSentences(d).join(" ")}
      </p>
      <Table className="mt-5 max-w-3xl table-fixed">
        <caption className="sr-only">
          How often the desk stopped each planted fault
        </caption>
        <TableHeader>
          <TableRow className="border-foreground/40">
            <TableHead className="h-auto pl-0 align-bottom">Fault</TableHead>
            <TableHead className="h-auto w-22 px-1 text-right align-bottom leading-tight whitespace-normal sm:w-32">
              Stopped
            </TableHead>
            <TableHead className="h-auto w-24 pr-0 pl-1 text-right align-bottom leading-tight whitespace-normal sm:w-44">
              Worst by the next fixing
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {d.faults.map((f) => (
            <TableRow key={f.id}>
              <TableHead
                scope="row"
                className="h-auto py-2 pr-2 pl-0 align-top leading-6 whitespace-normal"
              >
                <span className="font-bold">{f.name}</span>
                <span className="block text-sm leading-5 font-normal text-muted-foreground">
                  {stoppedBy(d, f)}
                </span>
              </TableHead>
              <TableCell className="px-1 py-2 text-right align-top leading-6 whitespace-normal">
                <span className="font-mono whitespace-nowrap">
                  {count(f.stopped)} of {count(f.planted)}
                </span>
                {f.missed > 0 && (
                  <span className="block text-sm leading-5 text-against">
                    {count(f.missed)} missed
                  </span>
                )}
              </TableCell>
              <TableCell className="py-2 pr-0 pl-1 text-right align-top font-mono leading-6 whitespace-normal">
                {f.next_fixing ? (
                  signedPercent(f.next_fixing.worst_share, 2)
                ) : (
                  <span className="text-sm text-muted-foreground">
                    Not worked out
                  </span>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
        The last column is the worst of the planted orders. It shows what the
        fault adds to the account by the next fixing if nobody stops it, after
        fees and without interest. {luckSentence(d)} A fault that stays longer
        could cost more.
      </p>
      <p className="mt-3 max-w-[42rem]">
        {loop} {exitsSentence(d)}
      </p>
      <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
        A stop switch, limits on price and size, a limit on repeated orders and
        a match with the account are all in the{" "}
        <a href={FIA}>advice of the Futures Industry Association</a>. We took
        ideas from it. We do not claim to meet it. {d.label}
      </p>
    </>
  )
}
