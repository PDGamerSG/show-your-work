import { Section } from "@/components/section"
import { Await } from "@/components/states"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { load } from "@/lib/data"
import { count, percent, signedPercent } from "@/lib/format"
import {
  actedText,
  mostNeeded,
  RULE_NAMES,
  rulesOffTitle,
  stopSentences,
  tested,
  untested,
  untestedSentence,
} from "@/lib/rules-off"
import type { Period, RulesOff as Facts, RulesRun } from "@/lib/types"
import { useData } from "@/lib/use-data"

export function RulesOff({ period }: { period: Period }) {
  const data = useData(`rules-off/${period}`, () => load.rulesOff(period))
  const facts = data.status === "ready" ? data.data : null
  return (
    <Section
      id="rules-off"
      lines={[2, 1]}
      title={
        facts ? rulesOffTitle(facts) : "Does each risk rule earn its place?"
      }
      intro={
        <p>
          We switched off one risk rule at a time, kept all the others, and
          traded the same votes again. A rule that made money less can still be
          worth it, if it kept a loss small.
        </p>
      }
      notes={
        facts
          ? [
              ["Rules", count(facts.rows.length)],
              ["Looked at after the result", "Yes"],
            ]
          : []
      }
    >
      <Await from={data} what="the risk rules" height={[1010, 760]}>
        {(d) => <OneByOne d={d} />}
      </Await>
    </Section>
  )
}

function OneByOne({ d }: { d: Facts }) {
  return (
    <div className="max-w-4xl">
      <p className="max-w-[42rem]">
        <strong>{mostNeeded(d)}</strong> {stopSentences(d)}
      </p>
      <Table className="mt-5 table-fixed">
        <caption className="sr-only">
          The result with one risk rule switched off at a time
        </caption>
        <TableHeader>
          <TableRow className="border-foreground/40">
            <TableHead className="w-[40%] pl-0">Switched off</TableHead>
            {["Total return", "Largest fall", "Worst trade"].map((name) => (
              <TableHead
                key={name}
                className="pr-0 pl-2 text-right whitespace-normal"
              >
                {name}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          <Row name="Nothing: our system" run={d.ours} strong />
          {tested(d).map((row) => (
            <Row
              key={row.rule}
              name={RULE_NAMES[row.rule]}
              note={actedText(row)}
              run={row}
            />
          ))}
        </TableBody>
      </Table>
      {untested(d).length > 0 && (
        <>
          <p className="mt-6 max-w-[42rem]">
            <strong>{untestedSentence(d)}</strong> Bigger bets, below, test the
            loss limits.
          </p>
          <ul className="mt-2 list-disc pl-5 leading-7">
            {untested(d).map((row) => (
              <li key={row.rule}>{RULE_NAMES[row.rule]}</li>
            ))}
          </ul>
        </>
      )}
      <p className="mt-4 max-w-[42rem] text-base leading-6 text-muted-foreground">
        The rules work together, so the differences do not add up. The worst
        trade is a share of the balance on the day it was ordered. {d.label}
      </p>
    </div>
  )
}

function Row({
  name,
  note,
  run,
  strong = false,
}: {
  name: string
  note?: string
  run: RulesRun
  strong?: boolean
}) {
  const cell = `py-2 pr-0 pl-2 text-right align-top font-mono text-sm leading-6 sm:text-base ${strong ? "font-bold" : ""}`
  return (
    <TableRow>
      <TableHead
        scope="row"
        className="h-auto py-2 pr-1 pl-0 align-top leading-6 whitespace-normal"
      >
        <span className={strong ? "font-bold" : undefined}>{name}</span>
        {note && (
          <span className="block font-normal text-muted-foreground">
            {note}
          </span>
        )}
      </TableHead>
      <TableCell className={cell}>{signedPercent(run.total_return)}</TableCell>
      <TableCell className={cell}>
        {percent(Math.abs(run.largest_fall))}
      </TableCell>
      <TableCell className={cell}>
        {percent(Math.abs(run.worst_trade), 2)}
      </TableCell>
    </TableRow>
  )
}
