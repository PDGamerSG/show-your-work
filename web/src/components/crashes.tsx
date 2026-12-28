import { useState } from "react"
import { Nothing } from "@/components/states"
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
import { count, date, percent, signedPercent } from "@/lib/format"
import type { Crash, CrashCase, Crashes, Period, Positions } from "@/lib/types"
import { cn } from "@/lib/utils"

function holdings(positions: Positions) {
  return (
    Object.entries(positions)
      .map(
        ([code, weight]) => `${CURRENCY_NAMES[code]} ${signedPercent(weight)}`
      )
      .join(", ") || "nothing"
  )
}

function comparison(event: Crash, threshold: number) {
  const rows: [string, (c: CrashCase) => string][] = [
    [
      "What it cost us then",
      (c) =>
        signedPercent(
          c.actual,
          c.actual && Math.abs(c.actual) < 0.0001 ? 3 : 2
        ),
    ],
    ["On a middle day", (c) => signedPercent(c.middle, 2)],
    ["On the worst day", (c) => signedPercent(c.worst, 2)],
    ["When that was", (c) => date(c.worst_date)],
    [`Days losing over ${percent(threshold, 0)}`, (c) => percent(c.over)],
  ]
  return (
    <Table
      aria-label="Balance changes with and without the jump rule"
      className="table-fixed leading-snug"
    >
      <TableHeader>
        <TableRow className="border-foreground/40">
          <TableHead scope="col" className="w-[37%] px-0">
            Jump rule
          </TableHead>
          <TableHead scope="col" className="px-0 text-right">
            On
          </TableHead>
          <TableHead scope="col" className="px-0 text-right">
            Off
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(([name, value]) => (
          <TableRow key={name}>
            <TableHead
              scope="row"
              className="px-0 py-1.5 align-middle text-balance"
            >
              {name}
            </TableHead>
            {[event.on, event.off].map((c, i) => (
              <TableCell
                key={i}
                className={cn(
                  "px-0 py-1.5 text-right align-middle tabular-nums",
                  name === "On the worst day" && "font-bold"
                )}
              >
                {value(c)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export function CrashDays({ data, period }: { data: Crashes; period: Period }) {
  const { events, threshold, franc_jump } = data
  const [selected, select] = useState("CHF")
  const event = events.find((e) => e.currency === selected) ?? events[0]
  if (!event)
    return (
      <Nothing title="No crashes to compare">
        There are no price changes on file.
      </Nothing>
    )
  const empty = events.filter((e) => !Object.keys(e.on.held).length).length
  const { start, end, currency, on, off } = event
  const franc = events.find((e) => e.currency === "CHF")
  const unchanged = events.every(
    (e) => Math.abs(e.on.actual - e.off.actual) < 0.00001
  )
  const same = holdings(on.held) === holdings(off.held)
  const practice = period === "development"
  return (
    <div className="max-w-4xl">
      <p>
        We held nothing when {empty} of {events.length} crashes began.{" "}
        <strong className="marker">
          {unchanged
            ? "The jump rule changed nothing in any of them."
            : "The jump rule changed little in them."}
        </strong>
      </p>
      <p className="mt-1 max-w-[44rem]">
        The rule limits each trade’s size, and it shows on other days.{" "}
        {franc && (
          <>
            If the franc had jumped on the worst day for us, we would have lost{" "}
            {percent(-franc.on.worst, 1)} with the rule and{" "}
            {percent(-franc.off.worst, 1)} without it.{" "}
          </>
        )}
        We already knew about that crash when we chose {percent(franc_jump, 0)}{" "}
        for the franc.
      </p>
      <ToggleGroup
        variant="outline"
        aria-label="Choose a crash"
        data-tour-control
        className="my-4 flex-wrap"
        value={[currency]}
        onValueChange={([value]) => value && select(value)}
      >
        {events.map((e) => (
          <ToggleGroupItem
            key={e.currency}
            value={e.currency}
            className="px-2 motion-reduce:transition-none max-sm:grow max-sm:flex-col max-sm:gap-0 max-sm:py-1 sm:px-3"
          >
            {e.name} <span>{e.start.slice(0, 4)}</span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div aria-live="polite" aria-atomic="true">
        <p>
          <strong>
            {CURRENCY_NAMES[currency]} {signedPercent(event.moves[currency])}
          </strong>
          {" · "}
          {date(start)} to {date(end)}.
          {practice && event.period === "final" && (
            <strong> This happened after practice.</strong>
          )}
          {!practice &&
            event.period === "development" &&
            " This happened in practice."}
        </p>
        <p>
          {same ? (
            <>Both replays started with {holdings(on.held)}.</>
          ) : (
            <>
              We held {holdings(on.held)} with the rule on and{" "}
              {holdings(off.held)} with it off.
            </>
          )}
          {currency === "CHF" &&
            " A fee at the last fixing caused the small loss."}
        </p>
        <p className="mt-2 max-w-[44rem] text-base leading-6 text-muted-foreground">
          The real balance includes costs. For {count(on.days)} other{" "}
          {practice ? "practice" : "final test"} days, we kept each day’s
          positions fixed. We applied only the price changes over both fixings.
        </p>
        <div className="mt-2 max-w-2xl">{comparison(event, threshold)}</div>
      </div>
      <details key={currency} className="max-w-2xl text-base leading-6">
        <summary className="w-fit cursor-pointer py-2.5 underline underline-offset-4">
          See all price moves and worst positions
        </summary>
        <p>
          Positions are shares of the balance. Plus means bought and minus means
          sold.
        </p>
        <Table
          aria-label="Currency moves and positions on the worst days"
          className="table-fixed leading-snug tabular-nums"
        >
          <TableHeader>
            <TableRow>
              <TableHead scope="col" className="w-[34%] px-0">
                Currency
              </TableHead>
              <TableHead scope="col" className="px-0 text-right">
                Move
              </TableHead>
              <TableHead scope="col" className="px-0 text-right">
                Rule on<span className="sr-only">, {date(on.worst_date)}</span>
              </TableHead>
              <TableHead scope="col" className="px-0 text-right">
                Rule off
                <span className="sr-only">, {date(off.worst_date)}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Object.entries(event.moves).map(([code, move]) => (
              <TableRow key={code}>
                <TableHead
                  scope="row"
                  className="px-0 py-1.5 align-middle text-balance"
                >
                  {CURRENCY_NAMES[code]}
                </TableHead>
                {[
                  move,
                  on.worst_positions[code],
                  off.worst_positions[code],
                ].map((value, i) => (
                  <TableCell
                    key={i}
                    className="px-0 py-1.5 text-right align-middle"
                  >
                    {value === undefined ? "None" : signedPercent(value)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </details>
    </div>
  )
}
