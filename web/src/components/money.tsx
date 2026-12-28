import type { ReactNode } from "react"
import { PassMark, VerdictMark } from "@/components/marks"
import { Part, Section } from "@/components/section"
import { Await, Nothing } from "@/components/states"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { load } from "@/lib/data"
import { count, date, plural, signedMoney, signedPercent } from "@/lib/format"
import { barRange, biggestStorms, bridgeSteps } from "@/lib/money"
import type {
  Bridge,
  Money as MoneyData,
  Period,
  SafetyRule,
} from "@/lib/types"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"

export function Money({ period }: { period: Period }) {
  const data = useData(`money/${period}`, () => load.money(period))
  return (
    <Section
      id="money"
      title="Where did the money go?"
      intro={data.status === "ready" && <p>{data.data.answer}</p>}
      notes={[["Promised in advance", "No"]]}
    >
      <Await from={data} what="the money" height={[4400, 2580]}>
        {(m) =>
          // Every trade pays a cost, so no costs means no trades.
          m.bridge.costs === 0 ? (
            <Nothing title="Nothing to explain">
              Without a trade there is no money to follow, no timing to test and
              no rule to judge.
            </Nothing>
          ) : (
            <>
              <TheBridge bridge={m.bridge} />
              <FactorSplit m={m} />
              <SystemFakes system={m.system} />
              <SafetyRules rules={m.rules} />
              <Storms storms={m.storms} />
            </>
          )
        }
      </Await>
    </Section>
  )
}

/** Keeps the minus sign on the same line as its number. */
const Amount = ({ of }: { of: number }) => (
  <span className="whitespace-nowrap">{signedMoney(of)}</span>
)

const Small = ({ children }: { children: ReactNode }) => (
  <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
    {children}
  </p>
)

interface BarRow {
  name: string
  note?: string
  from: number
  to: number
  amount: number
  total?: boolean
}

// The bar is an arrow, so its direction can be read without its colour.
const RIGHT =
  "polygon(0 0, calc(100% - min(100%, 9px)) 0, 100% 50%, calc(100% - min(100%, 9px)) 100%, 0 100%)"
const LEFT =
  "polygon(100% 0, min(100%, 9px) 0, 0 50%, min(100%, 9px) 100%, 100% 100%)"

/** Arrows on one shared scale. Right and green is money in, left and red is money out. */
function Arrows({
  rows,
  linked = false,
}: {
  rows: BarRow[]
  /** Draws a thin line from the end of each bar to the start of the next. */
  linked?: boolean
}) {
  const { low, high } = barRange(rows)
  const place = (dollars: number) => ((dollars - low) / (high - low)) * 100
  return (
    <dl className="mt-4 max-w-4xl">
      {rows.map((row, i) => {
        const left = Math.min(place(row.from), place(row.to))
        const width = Math.abs(place(row.to) - place(row.from))
        const up = row.to >= row.from
        const next = rows[i + 1]
        return (
          <div
            key={row.name}
            className={cn(
              "grid grid-cols-[1fr_auto] gap-x-4 border-b border-border sm:grid-cols-[14rem_1fr_6.5rem]",
              row.total &&
                "border-t-4 border-b-0 border-double border-t-foreground font-bold"
            )}
          >
            <dt className="pt-2.5 leading-snug sm:pb-2.5">
              {row.name}
              {row.note && (
                <span className="block text-base leading-snug font-normal text-muted-foreground">
                  {row.note}
                </span>
              )}
            </dt>
            <dd className="pt-2.5 text-right font-mono leading-snug whitespace-nowrap sm:order-3 sm:self-center sm:pt-0">
              {signedMoney(row.amount)}
            </dd>
            <dd
              aria-hidden="true"
              className="relative col-span-2 h-9 sm:order-2 sm:col-span-1 sm:h-auto sm:min-h-11"
            >
              <span
                className="absolute inset-y-0 w-px bg-foreground"
                style={{ left: `${place(0)}%` }}
              />
              {linked && next && !next.total && (
                <span
                  className="absolute top-1/2 bottom-0 hidden w-px bg-noview sm:block"
                  style={{ left: `${place(row.to)}%` }}
                />
              )}
              {linked && i > 0 && !row.total && (
                <span
                  className="absolute top-0 bottom-1/2 hidden w-px bg-noview sm:block"
                  style={{ left: `${place(row.from)}%` }}
                />
              )}
              {width > 0 && (
                <span
                  className={cn(
                    "absolute top-1/2 h-5 min-w-0.5 -translate-y-1/2",
                    row.total ? "bg-foreground" : up ? "bg-for" : "bg-against"
                  )}
                  style={{
                    left: `${left}%`,
                    width: `${width}%`,
                    clipPath: row.total ? undefined : up ? RIGHT : LEFT,
                  }}
                />
              )}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

function TheBridge({ bridge }: { bridge: Bridge }) {
  return (
    <>
      <p className="max-w-[42rem]">
        Start at $0 and read down. Each arrow starts where the last one ended.
      </p>
      <Arrows
        linked
        rows={bridgeSteps(bridge).map((step) => ({
          name: step.name,
          note: step.note,
          from: step.from,
          to: step.to,
          amount: bridge[step.id],
          total: step.id === "net",
        }))}
      />
      <Small>
        Green arrows to the right are money in. Red arrows to the left are money
        out. Amounts are rounded to whole dollars, so a sum can be $1 out.
      </Small>
    </>
  )
}

const COLUMNS: [keyof Bridge, string][] = [
  ["price", "Price moves"],
  ["interest", "Interest"],
  ["costs", "Trading costs"],
  ["markup", "Financing"],
  ["net", "Net"],
]

function FactorSplit({ m }: { m: MoneyData }) {
  const rows = [
    ...m.factors.rows,
    { factor: "all", name: "All five", ...m.factors.total },
  ]
  return (
    <Part title="Which factor made it, and which lost it?">
      <p className="max-w-[42rem]">{m.factors.answer}</p>
      <Table className="mt-4 hidden max-w-4xl md:table">
        <TableHeader>
          <TableRow className="border-foreground/40">
            <TableHead className="pl-0">Factor</TableHead>
            {COLUMNS.map(([id, name]) => (
              <TableHead key={id} className="text-right last:pr-0">
                {name}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow
              key={row.factor}
              // The table drops the last row's borders, so this one has to insist.
              className={cn(
                row.factor === "all" &&
                  "border-t-4! border-double! border-t-foreground!"
              )}
            >
              <TableHead scope="row" className="pl-0 align-middle font-bold">
                {row.name}
              </TableHead>
              {COLUMNS.map(([id]) => (
                <TableCell
                  key={id}
                  className={cn(
                    "text-right font-mono whitespace-nowrap last:pr-0",
                    id === "net" && "font-bold"
                  )}
                >
                  {signedMoney(row[id])}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <ul className="mt-4 border-t border-foreground/40 md:hidden">
        {rows.map((row) => (
          <li
            key={row.factor}
            className={cn(
              "border-b border-border py-4",
              row.factor === "all" &&
                "border-t-4 border-double border-t-foreground"
            )}
          >
            <h4 className="flex justify-between text-xl">
              {row.name}
              <span className="font-mono text-lg">{signedMoney(row.net)}</span>
            </h4>
            <dl className="mt-1 grid grid-cols-[1fr_auto] gap-x-4 text-base leading-6">
              {COLUMNS.slice(0, -1).map(([id, name]) => (
                <div key={id} className="contents">
                  <dt>{name}</dt>
                  <dd className="text-right font-mono">
                    {signedMoney(row[id])}
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
      <Small>
        These are fair shares: we try every mix of the five factors and split
        each line between them. Fair shares run without the account limits and
        add up to <Amount of={m.factors.total.net} />. The result at the top
        includes the limits and is <Amount of={m.bridge.net} />.
      </Small>
    </Part>
  )
}

function SystemFakes({ system }: { system: MoneyData["system"] }) {
  const { beaten, fakes } = system
  const lost = fakes - beaten
  return (
    <Part title="Would the wrong dates have done as well?">
      <p className="max-w-[42rem]">
        {system.answer}
        {beaten / fakes > 0.95 && (
          <>
            {" "}
            That is about our timing. Whether the profit itself is more than
            luck is another question, and{" "}
            <a href="#results">there the answer is still open</a>.
          </>
        )}
      </p>
      <div className="mt-4 max-w-4xl">
        <p>
          <span className="font-heading text-3xl leading-tight font-bold sm:text-4xl">
            {count(beaten)} of {count(fakes)}
          </span>{" "}
          fakes beaten
        </p>
        <div aria-hidden="true" className="mt-3 flex h-5 gap-0.5">
          {beaten > 0 && <span className="bg-for" style={{ flex: beaten }} />}
          {lost > 0 && (
            <span className="border-2 border-against" style={{ flex: lost }} />
          )}
        </div>
        <p className="mt-2 flex flex-wrap justify-between gap-x-6 text-base leading-6">
          <span>Filled: the real dates did better, {count(beaten)}</span>
          <span>Open: a fake did as well or better, {count(lost)}</span>
        </p>
      </div>
      <p className="mt-4 max-w-[42rem]">
        This asks whether the dates mattered. It does not show that the profit
        is above zero. That is a separate question, and{" "}
        <a href="#results">Results</a> answers it.
      </p>
      <Small>
        Looked at after the result. Not promised in advance. The middle fake
        ended with <Amount of={system.middle_fake} /> and the real dates with{" "}
        <Amount of={system.real_net} />, both without the account limits.
      </Small>
    </Part>
  )
}

function RuleWord({ word }: { word: string }) {
  return (
    <span className="flex items-center gap-2 font-bold whitespace-nowrap">
      {word === "can't tell" ? (
        <VerdictMark kind="unsure" />
      ) : (
        <PassMark
          passed={word === "helped" ? true : word === "hurt" ? false : null}
        />
      )}
      {word.charAt(0).toUpperCase() + word.slice(1)}
    </span>
  )
}

const effect = (rule: SafetyRule) =>
  rule.times_used === 0
    ? "none"
    : `${signedPercent(rule.effect_low)} to ${signedPercent(rule.effect_high)}`

function SafetyRules({ rules }: { rules: MoneyData["rules"] }) {
  return (
    <Part title="Did the safety rules help?">
      <p className="max-w-[42rem]">
        {rules.answer} We ran the whole period again with one rule switched off
        at a time.
      </p>
      <Table className="mt-4 hidden max-w-4xl md:table">
        <TableHeader>
          <TableRow className="border-foreground/40">
            <TableHead className="w-[42%] pl-0">Rule and what it did</TableHead>
            <TableHead className="text-right">With it</TableHead>
            <TableHead className="text-right">Without it</TableHead>
            <TableHead className="text-right">Likely effect</TableHead>
            <TableHead className="pr-0">Did it help?</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rules.rows.map((rule) => (
            <TableRow key={rule.rule}>
              <TableHead scope="row" className="py-3 pl-0 font-normal">
                <RuleText rule={rule} />
              </TableHead>
              <TableCell className="text-right font-mono">
                {signedPercent(rule.return_with)}
              </TableCell>
              <TableCell className="text-right font-mono">
                {signedPercent(rule.return_without)}
              </TableCell>
              <TableCell className="text-right font-mono">
                {effect(rule)}
              </TableCell>
              <TableCell className="pr-0">
                <RuleWord word={rule.word} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <ul className="mt-4 border-t border-foreground/40 md:hidden">
        {rules.rows.map((rule) => (
          <li key={rule.rule} className="border-b border-border py-4">
            <RuleText rule={rule} />
            <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-4 text-base leading-6">
              <dt>Return with it</dt>
              <dd className="text-right font-mono">
                {signedPercent(rule.return_with)}
              </dd>
              <dt>Return without it</dt>
              <dd className="text-right font-mono">
                {signedPercent(rule.return_without)}
              </dd>
              <dt>Likely effect</dt>
              <dd className="text-right font-mono">{effect(rule)}</dd>
              <dt>Did it help?</dt>
              <dd className="flex justify-end">
                <RuleWord word={rule.word} />
              </dd>
            </dl>
          </li>
        ))}
      </ul>
      <Small>
        The likely effect is where 95% of repeated estimates of the difference
        fall. Helped: all of that range is above zero. Hurt: all of it is below
        zero. Can't tell: it includes zero. Never used: the rule never acted.
        The rules affect each other, so the rows do not add up. No rule was
        changed because of this table.
      </Small>
    </Part>
  )
}

function RuleText({ rule }: { rule: SafetyRule }) {
  return (
    <>
      <strong className="block leading-snug">{rule.name}</strong>
      <span className="block leading-snug">{rule.what_it_does}</span>
      <span className="mt-1 block text-base leading-snug text-muted-foreground">
        {rule.rule === "daily_monthly" && rule.times_used === 0
          ? "It never had to refuse a trade."
          : rule.what_it_did}
      </span>
    </>
  )
}

function Storms({ storms }: { storms: MoneyData["storms"] }) {
  const { shown, others, othersGain } = biggestStorms(storms.episodes)
  const bar = (name: string, amount: number, note?: string): BarRow => ({
    name,
    note,
    amount,
    from: 0,
    to: amount,
  })
  return (
    <Part title="Was Storm one lucky event?">
      <p className="max-w-[42rem]">{storms.answer}</p>
      {shown.length === 0 ? (
        <div className="mt-4">
          <Nothing title="No storms to show">
            Storm only votes when prices move much more than normal.
          </Nothing>
        </div>
      ) : (
        <>
          <Arrows
            rows={[
              ...shown.map((storm) =>
                bar(
                  `From ${date(storm.from)}`,
                  storm.gain,
                  plural(storm.days, "stormy day")
                )
              ),
              ...(others > 0
                ? [
                    bar(
                      others === 1
                        ? "The other storm"
                        : `The other ${count(others)} storms`,
                      othersGain,
                      "Added together"
                    ),
                  ]
                : []),
              bar("Outside the storms", storms.between, "Trades still open"),
              { ...bar("All of it", storms.total), total: true },
            ]}
          />
          <Small>
            Each amount is the result with Storm's votes minus the result
            without them, without the account limits. Storm's fair share is a
            different number, because it also credits the factors that voted
            with it.
          </Small>
        </>
      )}
    </Part>
  )
}
