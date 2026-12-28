import { useState } from "react"
import { Button } from "@/components/ui/button"
import { signedPercent } from "@/lib/format"
import { sectionHref } from "../route"
import { BalanceChart } from "./chart"
import type { Desk } from "./desk"
import { FactsTable } from "./facts-table"
import type { Pack } from "./pack"
import { Panel } from "./parts"
import { Head, spanOf } from "./result"
import { lock } from "./session"
import { readSettings } from "./settings"
import { describe } from "./words"

const LESSON =
  "These years were used before: our own system was judged on them. So this is a lesson and not a test."

export function FinalYears({
  desk,
  locked,
  current,
  name,
  canLock,
}: {
  desk: Desk
  /** The system whose final years are open, if there is one. */
  locked: string | null
  current: string
  name: string
  /** It has traded, and its result is on the screen. */
  canLock: boolean
}) {
  const years = spanOf(desk, "final")
  return (
    <Panel id="final" title={`The final years, ${years}`}>
      {locked === null ? (
        <Closed
          key={current}
          years={years}
          name={name}
          canLock={canLock}
          onLock={() => lock(current)}
        />
      ) : (
        <Opened desk={desk} locked={locked} years={years} />
      )}
    </Panel>
  )
}

function Closed({
  years,
  name,
  canLock,
  onLock,
}: {
  years: string
  name: string
  canLock: boolean
  onLock: () => void
}) {
  const [sure, setSure] = useState(false)
  return (
    <div className="mt-1 max-w-[46rem] text-base leading-5.5">
      <p>
        You have not seen how your system did here. Lock one system to open
        these years. You can do this once, and there is no way back: every later
        try is marked as made after looking.
      </p>
      <p className="mt-2 text-muted-foreground">{LESSON}</p>
      {sure ? (
        <div className="mt-4">
          <p>
            Lock <strong className="text-pen">{name}</strong> for good?
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Button onClick={onLock} disabled={!canLock}>
              Lock it and open the years
            </Button>
            <Button variant="outline" onClick={() => setSure(false)}>
              Not yet
            </Button>
          </div>
        </div>
      ) : (
        <Button
          variant="outline"
          className="mt-4"
          disabled={!canLock}
          onClick={() => setSure(true)}
        >
          Open {years}
        </Button>
      )}
      {!canLock && (
        <p className="mt-2 text-muted-foreground">
          The system must trade before you can lock it.
        </p>
      )}
    </div>
  )
}

function read(key: string, { ours, currencies }: Pack) {
  return readSettings(new URLSearchParams(key), ours, currencies)
}

function Opened({
  desk,
  locked,
  years,
}: {
  desk: Desk
  locked: string
  years: string
}) {
  const { pack, market } = desk
  const s = read(locked, pack)
  const name = describe(s, pack)
  const before = desk.test(s, "development").facts
  const after = desk.test(s, "final")
  const ours = desk.test(pack.ours, "final")
  return (
    <>
      <p className="mt-1 text-base leading-5.5 text-pen">{name}</p>
      <p className="mt-1 text-base leading-5.5">
        It returned {signedPercent(before.totalReturn)} in practice and{" "}
        {signedPercent(after.facts.totalReturn)} in the final years.
      </p>
      <p className="mt-2 max-w-[46rem] text-base leading-5.5">
        <strong>These years are used up.</strong> Our own system was judged on
        them, and many other settings were tried on them later. So a good result
        here proves nothing. This is a lesson and not a test.{" "}
        <a href={sectionHref("tuning")}>See what tuning does to these years</a>.
      </p>
      <div className="mt-4 grid gap-x-8 gap-y-5 xl:grid-cols-[25rem_1fr]">
        <FactsTable
          label="The locked system in both periods"
          columns={[
            {
              id: "practice",
              head: "Yours, practice",
              facts: before,
            },
            {
              id: "final",
              head: <Head id="yours" name="Yours, final" />,
              facts: after.facts,
              strong: true,
            },
            {
              id: "ours",
              head: <Head id="ours" name="Ours, final" />,
              facts: ours.facts,
            },
          ]}
        />
        <BalanceChart
          market={market}
          yours={after.run}
          ours={ours.run}
          name={name}
          years={years}
          retired={after.facts.retired}
        />
      </div>
    </>
  )
}
