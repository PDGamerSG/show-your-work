import { useState } from "react"
import { Diamond, Key, PassMark } from "@/components/marks"
import { Part, Section } from "@/components/section"
import { Await } from "@/components/states"
import { Slider } from "@/components/ui/slider"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { count, date, signedPercent } from "@/lib/format"
import {
  GROUPS,
  loadReady,
  lostSentence,
  newLowSentence,
  noSkillSentence,
  reach,
  readYear,
  readyTitle,
  recordSentence,
  shortYearSentence,
  STATES,
  type CheckRow,
  type ReadyFacts,
  type State,
} from "@/lib/lab-ready"
import { useData } from "@/lib/use-data"

const inState = (d: ReadyFacts, state: State) =>
  count(d.rows.filter((row) => row.state === state).length)

export function Ready() {
  const data = useData("lab/ready", loadReady)
  const facts = data.status === "ready" ? data.data : null
  return (
    <Section
      id="ready"
      lines={[3, 2]}
      title={facts ? readyTitle(facts) : "Is it ready for real money?"}
      intro={
        <p>
          Nothing here can place a real order, and nothing here is advice. This
          list shows what must be true before anyone could trust a system like
          this. We wrote it after both results were known.
        </p>
      }
      notes={
        facts
          ? [
              ["Met", inState(facts, "met")],
              ["Not met", inState(facts, "not met")],
              ["Not started", inState(facts, "not started")],
            ]
          : []
      }
    >
      <Await from={data} what="the checks" height={[4552, 2836]}>
        {(d) => (
          <>
            {GROUPS.map(([group, name]) => (
              <Part key={group} title={name}>
                <Checks rows={d.rows.filter((row) => row.group === group)} />
              </Part>
            ))}
            <Part title="How should a next year look?">
              <NextYear d={d} />
            </Part>
            <Part title="When a practice run must stop">
              <ul className="max-w-[42rem] list-disc space-y-2 pl-5">
                {d.stops.map((stop) => (
                  <li key={stop}>{stop}</li>
                ))}
              </ul>
              <p className="mt-3 max-w-[42rem]">
                A person finds the cause first. Nothing starts again by itself.
              </p>
              <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
                {d.label}
              </p>
            </Part>
          </>
        )}
      </Await>
    </Section>
  )
}

function Checks({ rows }: { rows: CheckRow[] }) {
  return (
    <ul className="max-w-4xl divide-y divide-border border-t border-border">
      {rows.map((row) => {
        const { word, passed } = STATES[row.state]
        return (
          <li
            key={row.id}
            className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[8rem_minmax(0,1fr)]"
          >
            <p className="flex items-center gap-2 self-start font-bold">
              <PassMark passed={passed} />
              {word}
            </p>
            <div className="max-w-[42rem]">
              <p className="font-bold">{row.check}</p>
              <p className="text-base leading-6 text-muted-foreground">
                {row.now}{" "}
                <span className="whitespace-nowrap">
                  See:{" "}
                  {row.link ? (
                    <a href={`#${row.link}`} className="text-foreground">
                      {row.see}
                    </a>
                  ) : (
                    row.see
                  )}
                </span>
              </p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function NextYear({ d }: { d: ReadyFacts }) {
  // The slider counts in tenths of a percent, so every step is a whole number.
  const [tenths, setTenths] = useState(0)
  const value = tenths / 1000
  const { zone, beside } = readYear(d, value)
  const end = reach(d)
  return (
    <div className="max-w-4xl">
      <p className="max-w-[42rem]">
        If the system behaves as it did in the tests, a next year should land
        among the tested years. {lostSentence(d)}
      </p>
      <p className="mt-6 font-bold">
        Make up a next year:{" "}
        <span className="font-mono">{signedPercent(value)}</span>
      </p>
      {/* The space at both ends keeps the thumb and the marks inside. */}
      <div className="px-3">
        <YearLine d={d} value={value} end={end} />
        <Slider
          label="Made-up return of a next year"
          valueText={`${signedPercent(value)}. ${zone.name}`}
          min={-end * 10}
          max={end * 10}
          value={tenths}
          onValueChange={setTenths}
        />
      </div>
      <ul className="flex flex-wrap gap-x-6 gap-y-1 text-base leading-6">
        <Key
          mark={
            <path d="M12 3V21" stroke="var(--foreground)" strokeWidth="2" />
          }
        >
          One tested year
        </Key>
        <Key
          mark={<path d="M0 12H24" stroke="var(--pencil)" strokeWidth="12" />}
        >
          Middle half of them
        </Key>
        <Key mark={<Diamond cx={12} cy={12} />}>Your year</Key>
      </ul>
      <p
        role="status"
        className="mt-4 min-h-33 max-w-[42rem] sm:min-h-20 lg:min-h-14"
      >
        <strong>{zone.name}.</strong> {beside} {zone.means}
      </p>
      <p className="mt-3 max-w-[42rem]">
        <strong>Landing inside the band proves nothing about an edge.</strong>{" "}
        {noSkillSentence(d)} {newLowSentence(d)}
      </p>
      <Spreads d={d} />
      <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
        {shortYearSentence(d)} The stretches in the last column overlap. We
        fixed what each part of the band means on {date(d.written)}, before any
        next year.
      </p>
      <h4 className="mt-6">How long would a record have to be?</h4>
      <p className="mt-2 max-w-[42rem]">
        {recordSentence(d)} So a new year cannot show an edge. A bad one is a
        reason to look for a fault, and a normal one does not rule a fault out.
      </p>
    </div>
  )
}

/** Every tested year on one line, with the visitor's year among them. */
function YearLine({
  d,
  value,
  end,
}: {
  d: ReadyFacts
  value: number
  end: number
}) {
  const at = (x: number) => `${50 + (x * 100 * 50) / end}%`
  const { band } = d
  const named = [band.lowest, band.highest].map((x) =>
    d.years.find((y) => y.return === x)
  )
  return (
    <div
      role="img"
      aria-label={`${count(band.count)} tested years on a line from ${signedPercent(-end / 100, 0)} to ${signedPercent(end / 100, 0)}. The lowest is ${signedPercent(band.lowest)} and the highest ${signedPercent(band.highest)}.`}
      className="relative mt-2 h-24 text-sm leading-none"
    >
      {named.map(
        (y) =>
          y && (
            <span
              key={y.year}
              className="absolute top-1 -translate-x-1/2 text-center leading-4 text-muted-foreground"
              style={{ left: at(y.return) }}
            >
              {y.year}
              <span className="block">{signedPercent(y.return)}</span>
            </span>
          )
      )}
      <span
        className="absolute top-14 h-0.5 -translate-y-1/2 bg-pencil"
        style={{
          left: at(band.lowest),
          right: `calc(100% - ${at(band.highest)})`,
        }}
      />
      <span
        className="absolute top-14 h-4 -translate-y-1/2 bg-pencil"
        style={{
          left: at(band.lower),
          right: `calc(100% - ${at(band.upper)})`,
        }}
      />
      {d.years.map((y) => (
        <span
          key={y.year}
          data-year={y.year}
          className="absolute top-14 h-5 w-0.5 -translate-1/2 bg-foreground"
          style={{ left: at(y.return) }}
        />
      ))}
      <svg
        viewBox="0 0 24 24"
        className="absolute top-14 size-6 -translate-1/2"
        style={{ left: at(value) }}
      >
        <Diamond cx={12} cy={12} />
      </svg>
      {[-end, 0, end].map((x) => (
        <span
          key={x}
          className="absolute bottom-0 -translate-x-1/2 text-muted-foreground"
          style={{ left: at(x / 100) }}
        >
          {signedPercent(x / 100, 0)}
        </span>
      ))}
    </div>
  )
}

const SPREAD = [
  ["Lowest", "lowest"],
  ["Lower quarter", "lower"],
  ["Middle", "middle"],
  ["Upper quarter", "upper"],
  ["Highest", "highest"],
] as const

function Spreads({ d }: { d: ReadyFacts }) {
  const both = [d.band, d.rolling]
  return (
    <Table className="mt-6 max-w-2xl table-fixed">
      <caption className="sr-only">
        How the tested years were spread out
      </caption>
      <TableHeader>
        <TableRow className="border-foreground/40">
          <TableHead className="w-[34%] pl-0">Return</TableHead>
          <TableHead className="px-0 text-right whitespace-normal">
            Calendar years
          </TableHead>
          <TableHead className="pr-0 text-right whitespace-normal">
            Any {count(d.rolling.length)} daily prices in a row
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {SPREAD.map(([name, key]) => (
          <TableRow key={key}>
            <TableHead scope="row" className="py-1.5 pl-0">
              {name}
            </TableHead>
            {both.map((spread, i) => (
              <TableCell key={i} className="px-0 py-1.5 text-right font-mono">
                {signedPercent(spread[key])}
              </TableCell>
            ))}
          </TableRow>
        ))}
        <TableRow>
          <TableHead scope="row" className="py-1.5 pl-0">
            Lost money
          </TableHead>
          {both.map((spread, i) => (
            <TableCell key={i} className="px-0 py-1.5 text-right font-mono">
              {count(spread.lost)} of {count(spread.count)}
            </TableCell>
          ))}
        </TableRow>
      </TableBody>
    </Table>
  )
}
