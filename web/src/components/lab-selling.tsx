import { useState } from "react"
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"
import { Diamond, Key } from "@/components/marks"
import { Fold } from "@/components/fold"
import { Part, Section } from "@/components/section"
import { Await } from "@/components/states"
import { ChartContainer } from "@/components/ui/chart"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { count, money, percent, signedMoney, signedPercent } from "@/lib/format"
import {
  costSentence,
  entrySentences,
  filledCount,
  firstPick,
  gapSentence,
  holdsOf,
  idOf,
  type Kind,
  loadSelling,
  PERIODS,
  pickSentence,
  ruleSentence,
  type Selling as Facts,
  sellingTitle,
  shortName,
  sizeText,
  type Way,
  waysIn,
  winnerSentence,
  winRateTitle,
} from "@/lib/lab-selling"
import { niceTicks } from "@/lib/results"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"

export function Selling() {
  const data = useData("lab/selling", loadSelling)
  const facts = data.status === "ready" ? data.data : null
  return (
    <Section
      id="selling"
      lines={[2, 1]}
      title={facts ? sellingTitle(facts) : "Is there a better time to sell?"}
      intro={
        <p>
          Every trade needs a rule for closing it. Traders call that rule the{" "}
          <strong>exit</strong>. We opened trades on the same votes as before
          and changed only the exit. Pick one and compare it with ours.
        </p>
      }
      notes={
        facts
          ? [
              ["Ways to sell", count(facts.periods.final.ways.length)],
              ["Comparisons", count(facts.comparisons)],
              ["Looked at after the result", "Yes"],
            ]
          : []
      }
    >
      <Await from={data} what="the ways to sell" height={[4690, 3590]}>
        {(d) => <Ways d={d} />}
      </Await>
    </Section>
  )
}

function Ways({ d }: { d: Facts }) {
  const [picked, setPicked] = useState(() => firstPick(d))
  return (
    <>
      <Picker d={d} picked={picked} pick={setPicked} />
      <Compared d={d} picked={picked} />

      <Part title={winRateTitle(d)}>
        <p className="max-w-[42rem]">
          The win rate is the share of trades that made money after costs. It
          does not say how big the wins and the losses were.
        </p>
        {PERIODS.map(([id, name]) => (
          <p key={id} className="mt-3 max-w-[42rem]">
            {winnerSentence(name, d.periods[id])}
          </p>
        ))}
        <Every d={d} picked={picked} />
        <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
          On a scale where 1 means win rate and money put the ways in the same
          order, 0 means no link and −1 means the opposite order, they score{" "}
          {score(d.periods.development.win_rate_link)} in practice and{" "}
          {score(d.periods.final.win_rate_link)} in the final test.
        </p>
      </Part>

      <Part title="What does trading more often cost?">
        <p className="max-w-[42rem]">
          {PERIODS.map(([id, name]) => costSentence(name, d.periods[id])).join(
            " "
          )}
        </p>
        <HoldingTime d={d} picked={picked} />
      </Part>

      <Part title="Did our opening days matter?">
        <EntryDays d={d} />
      </Part>

      <Part title="How we tested it">
        <Fold title="Show the rules">
          <Rules d={d} />
        </Fold>
      </Part>
    </>
  )
}

const score = (x: number) => x.toFixed(2).replace("-", "−")

const ROWS: [kind: Kind, name: string, columns: string][] = [
  ["own", "Our own exit", "grid-cols-1"],
  ["hold", "Sell after this many fixings", "grid-cols-4"],
  ["gain", "Sell at a gain of", "grid-cols-3"],
  ["trail", "Sell after a fall from the best price of", "grid-cols-2"],
]

function Picker({
  d,
  picked,
  pick,
}: {
  d: Facts
  picked: string
  pick: (id: string) => void
}) {
  const { ways } = d.periods.final
  return (
    <div>
      <div className="grid gap-x-10 gap-y-5 md:grid-cols-[auto_1fr]">
        {ROWS.map(([kind, name, columns]) => (
          <div key={kind}>
            <p id={`sell-${kind}`} className="font-bold">
              {name}
            </p>
            <ToggleGroup
              variant="outline"
              aria-labelledby={`sell-${kind}`}
              value={[picked]}
              onValueChange={([id]) => id && pick(id)}
              className={cn("mt-2 grid w-full sm:flex sm:flex-wrap", columns)}
            >
              {ways
                .filter((way) => way.kind === kind)
                .map((way) => (
                  <ToggleGroupItem
                    key={idOf(way)}
                    value={idOf(way)}
                    aria-label={shortName(way)}
                    className="min-h-11 px-1 sm:min-w-14 sm:px-3"
                  >
                    {kind === "own" ? "Ours" : sizeText(way)}
                  </ToggleGroupItem>
                ))}
            </ToggleGroup>
          </div>
        ))}
      </div>
      <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
        A fixing is the one official price of a working day. 21 fixings are
        about a month, and 252 are about a year.
      </p>
    </div>
  )
}

const MEASURES: [name: string, value: (way: Way) => string][] = [
  ["Trades that won", (w) => percent(w.win_rate)],
  ["Total return", (w) => signedPercent(w.total_return)],
  ["Before costs", (w) => signedPercent(w.before_costs)],
  ["Cost of orders", (w) => percent(w.costs_share)],
  ["Cost of holding", (w) => percent(w.holding_share)],
  ["Largest fall", (w) => percent(w.largest_fall)],
  ["Trades", (w) => count(w.trades)],
  ["Average win", (w) => signedMoney(w.average_win)],
  ["Average loss", (w) => signedMoney(w.average_loss)],
]

/** Win rate and money come first, side by side with ours. */
function Compared({ d, picked }: { d: Facts; picked: string }) {
  const both = waysIn(d, picked)
  const own = both[0].way.kind === "own"
  return (
    <div className="mt-6">
      <div
        role="status"
        className="min-h-64 max-w-[42rem] sm:min-h-38 lg:min-h-32"
      >
        <p>
          <strong>{shortName(both[0].way)}.</strong> {ruleSentence(both[0].way)}
        </p>
        {both.map((x) => (
          <p key={x.period} className="mt-2">
            {pickSentence(x.name, x.way, x.own)}
          </p>
        ))}
      </div>
      <div className="mt-4 grid gap-x-12 gap-y-8 md:grid-cols-2">
        {both.map((x) => (
          <div key={x.period}>
            <Table className="table-fixed">
              <caption className="sr-only">
                {x.name}: {shortName(x.way)} beside our own exit
              </caption>
              <TableHeader>
                <TableRow className="border-foreground/40">
                  <TableHead className="w-[42%] pl-0">{x.name}</TableHead>
                  <TableHead className="px-1 text-right whitespace-normal">
                    {own ? "Your pick" : shortName(x.way)}
                  </TableHead>
                  <TableHead className="pr-0 pl-1 text-right">Ours</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {MEASURES.map(([name, value], i) => (
                  <TableRow key={name}>
                    <TableHead
                      scope="row"
                      className={cn(
                        "h-auto py-1.5 pr-1 pl-0 align-middle leading-6 whitespace-normal",
                        i < 2 ? "font-bold" : "font-normal"
                      )}
                    >
                      {name}
                    </TableHead>
                    {[x.way, x.own].map((way, side) => (
                      <TableCell
                        key={side}
                        className={cn(
                          "py-1.5 pr-0 pl-1 text-right align-middle font-mono leading-6",
                          i < 2 && "text-lg font-bold"
                        )}
                      >
                        {value(way)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p className="mt-3 min-h-24 max-w-[42rem] text-base leading-6 text-muted-foreground lg:min-h-16">
              {gapSentence(x.way)}
            </p>
          </div>
        ))}
      </div>
      <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
        Costs are a share of the starting balance of {money(1_000_000)}. Total
        return is the return before costs, less both kinds of cost. Holding is
        charged at 0.5% a year on the size of a position. We compared the{" "}
        {count(d.comparisons / 2)} other ways with ours in both periods, and
        corrected the chances for all {count(d.comparisons)} comparisons.
      </p>
    </div>
  )
}

/** Every way, so that nobody sees only the kindest one. */
function Every({ d, picked }: { d: Facts; picked: string }) {
  const { development, final } = d.periods
  return (
    <Table className="mt-5 max-w-3xl table-fixed">
      <caption className="sr-only">
        Win rate and total return of every way to sell
      </caption>
      <TableHeader>
        <TableRow>
          <TableHead
            rowSpan={2}
            className="w-[28%] pl-0 align-bottom sm:w-[30%]"
          >
            Way to sell
          </TableHead>
          {PERIODS.map(([id, name]) => (
            <TableHead
              key={id}
              colSpan={2}
              scope="colgroup"
              className="h-auto px-0 pt-2 text-right"
            >
              {name}
            </TableHead>
          ))}
        </TableRow>
        <TableRow className="border-foreground/40">
          {PERIODS.flatMap(([id]) =>
            ["Won", "Return"].map((what) => (
              <TableHead
                key={id + what}
                className="h-auto px-0 pb-2 text-right font-normal"
              >
                {what}
              </TableHead>
            ))
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {development.ways.map((way, i) => {
          const yours = idOf(way) === picked
          return (
            <TableRow key={idOf(way)}>
              <TableHead
                scope="row"
                className={cn(
                  "h-auto py-1.5 pr-1 pl-0 align-middle leading-6 whitespace-normal",
                  yours ? "font-bold" : "font-normal"
                )}
              >
                {way.kind === "own" ? "Ours" : shortName(way)}
                {yours && (
                  <>
                    <svg
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      className="ml-0.5 inline-block size-3.5 sm:ml-1 sm:size-4"
                    >
                      <Diamond cx={12} cy={12} />
                    </svg>
                    <span className="sr-only">, your pick</span>
                  </>
                )}
              </TableHead>
              {[way, final.ways[i]].flatMap((w, side) => [
                <TableCell key={`won-${side}`} className={cell(yours)}>
                  {percent(w.win_rate, 0)}
                </TableCell>,
                <TableCell key={`return-${side}`} className={cell(yours)}>
                  {signedPercent(w.total_return)}
                </TableCell>,
              ])}
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}

const cell = (yours: boolean) =>
  cn(
    "px-0 py-1.5 text-right align-middle font-mono text-sm leading-6 sm:text-base",
    yours && "font-bold"
  )

const LINES = {
  before_costs: {
    stroke: "var(--noview)",
    strokeWidth: 2,
    strokeDasharray: "7 4",
  },
  total_return: { stroke: "var(--foreground)", strokeWidth: 3 },
} as const

const axis = {
  tickLine: false,
  axisLine: { stroke: "var(--noview)" },
  tickMargin: 8,
}

/** The gap between the two lines is what trading cost. */
function HoldingTime({ d, picked }: { d: Facts; picked: string }) {
  // One scale for both periods, so that the same height means the same money.
  const ticks = niceTicks([
    0,
    ...PERIODS.flatMap(([id]) =>
      holdsOf(d.periods[id]).flatMap((w) => [w.before_costs, w.total_return])
    ),
  ])
  return (
    <figure className="mt-5">
      <figcaption className="text-base leading-6 text-muted-foreground">
        Total return by the number of fixings held. The space between the lines
        is what the orders and the holding cost.
      </figcaption>
      <div className="mt-3 grid gap-x-12 gap-y-6 md:grid-cols-2">
        {PERIODS.map(([id, name]) => {
          const holds = holdsOf(d.periods[id])
          const yours = holds.find((w) => idOf(w) === picked)
          return (
            <div key={id}>
              <p className="font-bold">{name}</p>
              <ChartContainer
                config={{}}
                role="group"
                aria-label={`Line chart, ${name}. ${holds.map((w) => `${count(w.size)} fixings: ${signedPercent(w.before_costs)} before costs, ${signedPercent(w.total_return)} after`).join(". ")}.`}
                className="mt-2 aspect-auto h-64 w-full text-sm"
              >
                <LineChart
                  data={holds}
                  margin={{ top: 12, right: 12, bottom: 4, left: 0 }}
                >
                  <CartesianGrid vertical={false} stroke="var(--grid)" />
                  <XAxis
                    dataKey="size"
                    type="category"
                    interval={0}
                    {...axis}
                  />
                  <YAxis
                    domain={[ticks[0], ticks[ticks.length - 1]]}
                    ticks={ticks}
                    width={52}
                    tickFormatter={(v: number) => percent(v, 0)}
                    {...axis}
                    axisLine={false}
                  />
                  <ReferenceLine y={0} stroke="var(--noview)" />
                  {(["before_costs", "total_return"] as const).map((key) => (
                    <Line
                      key={key}
                      dataKey={key}
                      type="linear"
                      dot={false}
                      activeDot={false}
                      isAnimationActive={false}
                      {...LINES[key]}
                    />
                  ))}
                  {yours && (
                    <ReferenceDot
                      x={yours.size}
                      y={yours.total_return}
                      shape={Diamond}
                    />
                  )}
                </LineChart>
              </ChartContainer>
            </div>
          )
        })}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-base leading-6">
        <Key mark={<path d="M0 12H24" {...LINES.before_costs} />}>
          Before costs
        </Key>
        <Key mark={<path d="M0 12H24" {...LINES.total_return} />}>
          After costs
        </Key>
        {picked.startsWith("hold") && (
          <Key mark={<Diamond cx={12} cy={12} />}>Your pick</Key>
        )}
      </ul>
    </figure>
  )
}

function EntryDays({ d }: { d: Facts }) {
  const { development, final } = d.periods
  const [answer, other] = entrySentences(d)
  return (
    <>
      <p className="max-w-[42rem]">
        We took all our opening orders, moved them together to other days, and
        held them just as long. If our days were good ones, our trades should
        earn more than the moved ones. <strong>{answer}</strong> {other}
      </p>
      <Fold title="Show every holding time">
        <Table className="mt-4 max-w-3xl table-fixed">
          <caption className="sr-only">
            Average gain of our trades before order costs, and the share of
            moved copies they beat
          </caption>
          <TableHeader>
            <TableRow>
              <TableHead rowSpan={2} className="w-[22%] pl-0 align-bottom">
                Held for
              </TableHead>
              {PERIODS.map(([id, name]) => (
                <TableHead
                  key={id}
                  colSpan={2}
                  scope="colgroup"
                  className="h-auto px-0 pt-2 text-right"
                >
                  {name}
                </TableHead>
              ))}
            </TableRow>
            <TableRow className="border-foreground/40">
              {PERIODS.flatMap(([id]) =>
                ["Gain", "Beat"].map((what) => (
                  <TableHead
                    key={id + what}
                    className="h-auto px-0 pb-2 text-right font-normal"
                  >
                    {what}
                  </TableHead>
                ))
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {development.entry_days.map((day, i) => (
              <TableRow key={day.hold}>
                <TableHead
                  scope="row"
                  className="h-auto py-1.5 pr-1 pl-0 align-middle leading-6 font-normal"
                >
                  {count(day.hold)}
                </TableHead>
                {[day, final.entry_days[i]].flatMap((x, side) => [
                  <TableCell key={`gain-${side}`} className={cell(false)}>
                    {signedPercent(x.ours, 2)}
                  </TableCell>,
                  <TableCell key={`beat-${side}`} className={cell(false)}>
                    {percent(x.beaten / x.random_tries, 0)}
                  </TableCell>,
                ])}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
          "Gain" is our average trade before order costs, without the stop or
          the size limits. "Beat" is the share of moved copies that earned less.
          Moves by a few days give nearly the same trades, above all for long
          holds.
        </p>
      </Fold>
    </>
  )
}

function Rules({ d }: { d: Facts }) {
  const { asked, missed } = filledCount(d)
  return (
    <ul className="max-w-[42rem] list-disc space-y-2 pl-5">
      <li>
        We wrote down the list of ways before we saw any result. Our stop, bet
        sizes, costs and account limits stayed on for all of them. We added the
        stricter test of the opening days, with every move, after we saw the
        first answer.
      </li>
      <li>
        We decide at one fixing and trade at the next. So a sale at a gain of 1%
        can end up with more or less than 1%.
      </li>
      <li>
        After a sale, the same side may open again only once our net vote has
        dropped below {count(d.enter_votes)}. Without this rule we would buy
        back the next day.
      </li>
      <li>
        The limits sometimes refuse a trade. Our first list of openings did not
        know that: {count(missed)} of its {count(asked)} orders, over all ways
        and both periods, did not open. We corrected the list until it matched
        the trades that were made.
      </li>
      <li>
        These years were used before, and we tried many ways. Nothing here
        proves that one of them will do better later. {d.label}
      </li>
    </ul>
  )
}
