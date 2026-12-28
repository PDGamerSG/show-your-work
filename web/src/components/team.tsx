import { useState } from "react"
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
import { load } from "@/lib/data"
import { FACTORS } from "@/lib/day"
import { count, percent, plural, signedPercent } from "@/lib/format"
import { best, findTeam, teamName, whyNoTrades } from "@/lib/team"
import type { FactorId, Played, Team as TeamData, Teams } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"

const ALL: FactorId[] = FACTORS.map((f) => f.id)

export function Team() {
  const data = useData("teams", load.teams)
  return (
    <Section
      id="team"
      title="Pick your team, then lock it in"
      intro={
        <p>
          Switch factors on and off and see how each team did in the practice
          years. The final test stays closed until you lock a team in. We fixed
          our five before we opened it, too.
        </p>
      }
      notes={
        data.status === "ready"
          ? [
              ["Possible teams", count(data.data.teams.length)],
              ["Promised in advance", "No"],
            ]
          : []
      }
    >
      <Await from={data} what="the teams" height={[445, 287]}>
        {(teams) => <Picker data={teams} />}
      </Await>
    </Section>
  )
}

function Picker({ data }: { data: Teams }) {
  const [picked, setPicked] = useState<FactorId[]>(ALL)
  const [locked, setLocked] = useState(false)
  const [seen, setSeen] = useState(false)
  const team = findTeam(data.teams, picked)
  if (!team) throw new Error("This team is missing from teams.json.")
  const idle = whyNoTrades(team.factors, data.votes_needed)

  function press() {
    setSeen(true)
    setLocked(!locked)
  }

  return (
    <>
      <ToggleGroup
        multiple
        variant="outline"
        aria-label="Factors on your team"
        disabled={locked}
        value={picked}
        onValueChange={(value) => setPicked(value as FactorId[])}
        className="flex-wrap"
      >
        {FACTORS.map(({ id, name }) => (
          <ToggleGroupItem
            key={id}
            value={id}
            className="gap-2 px-4 disabled:opacity-75"
          >
            <OnOff on={picked.includes(id)} />
            {name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <div
        aria-live="polite"
        className="mt-6 grid max-w-4xl gap-x-10 gap-y-6 border-t border-border pt-6 sm:grid-cols-2"
      >
        <Score title="Practice" played={team.development} />
        {locked ? (
          <Score title="Final test" played={team.final} />
        ) : (
          <div>
            <h3 className="text-xl">Final test</h3>
            <p className="mt-1 text-muted-foreground">
              Closed until you lock your team in.
            </p>
          </div>
        )}
        {idle && <p className="max-w-[42rem] sm:col-span-2">{idle}</p>}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
        {/* One button with two names, so a keyboard user keeps their place. */}
        <Button variant={locked ? "outline" : "default"} onClick={press}>
          {locked ? "Pick another team" : "Lock my team in"}
        </Button>
        {locked && (
          <p className="font-bold text-pen">
            You locked in: {teamName(team.factors)}
          </p>
        )}
        {!locked && seen && (
          <p>You have seen the final test now, so this pick is not blind.</p>
        )}
      </div>

      {locked && <Others teams={data.teams} yours={team} />}
      <p className="mt-6 max-w-[42rem] text-base leading-6 text-muted-foreground">
        {data.label} Every team trades with the published rules, costs and
        account limits.
      </p>
    </>
  )
}

/** A filled or an empty box, so "on" can be seen without the colour. */
function OnOff({ on }: { on: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
    >
      <rect x="1.5" y="1.5" width="13" height="13" strokeWidth="1.5" />
      {on && <path d="M4 8.5 7 11.5 12 4.5" strokeWidth="2.25" />}
    </svg>
  )
}

function Score({ title, played }: { title: string; played: Played }) {
  return (
    <div>
      <h3 className="text-xl">{title}</h3>
      <p className="mt-1 font-heading text-4xl leading-tight font-bold">
        {signedPercent(played.total_return)}
      </p>
      <p className="text-base leading-6 text-muted-foreground">
        {plural(played.trades, "trade")}. Largest fall{" "}
        {percent(Math.abs(played.largest_fall))}.
      </p>
    </div>
  )
}

const madeOrLost = (share: number) =>
  `${share < 0 ? "lost" : "made"} ${percent(Math.abs(share))}`

function Others({ teams, yours }: { teams: TeamData[]; yours: TeamData }) {
  const ours = findTeam(teams, ALL)
  const practice = best(teams, "development")
  const final = best(teams, "final")
  if (!ours || !practice || !final) return null
  const rows: [string, TeamData][] = [
    ["Your team", yours],
    ["Our five", ours],
    ["Best in practice", practice],
    ["Best in the final test", final],
  ]
  return (
    <Part title="What the best teams did next">
      <p className="max-w-[42rem]">
        The best team in practice was {teamName(practice.factors)}. It{" "}
        {madeOrLost(practice.development.total_return)}, and then{" "}
        {madeOrLost(practice.final.total_return)} in the final test.
      </p>
      {final !== ours && (
        <p className="mt-3 max-w-[42rem]">
          Our five did not win the final test either. {teamName(final.factors)}{" "}
          {madeOrLost(final.final.total_return)} there, and we{" "}
          {madeOrLost(ours.final.total_return)}. But in practice that team{" "}
          {madeOrLost(final.development.total_return)}, so the practice years
          did not point to it.
        </p>
      )}
      <Table className="mt-4 max-w-4xl">
        <TableHeader>
          <TableRow className="border-foreground/40">
            <TableHead className="pl-0">Team</TableHead>
            <TableHead className="text-right">Practice</TableHead>
            <TableHead className="pr-0 text-right">Final test</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(([name, team]) => (
            <TableRow key={name}>
              <TableHead
                scope="row"
                className="py-4 pl-0 align-top leading-snug font-normal whitespace-normal"
              >
                <strong
                  className={cn("block", name === "Your team" && "text-pen")}
                >
                  {name}
                </strong>
                {teamName(team.factors)}
              </TableHead>
              <TableCell className="text-right font-mono whitespace-nowrap">
                {signedPercent(team.development.total_return)}
              </TableCell>
              <TableCell className="pr-0 text-right font-mono whitespace-nowrap">
                {signedPercent(team.final.total_return)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="mt-4 max-w-[42rem]">
        This is weak evidence. There are only two periods, and most teams share
        members, so they win and lose together. It does not show which team is
        best. We kept our five because we had fixed them before the final test.
      </p>
    </Part>
  )
}
