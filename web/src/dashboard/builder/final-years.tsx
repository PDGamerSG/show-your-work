import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { signedPercent } from "@/lib/format"
import { sectionHref } from "../route"
import { BalanceChart } from "./chart"
import type { Desk } from "./desk"
import { FactsTable } from "./facts-table"
import type { Pack } from "./pack"
import { Panel } from "./parts"
import { Head, spanOf } from "./result"
import { lock, type Session } from "./session"
import { isPublished, readSettings } from "./settings"
import { describe, NO_STORAGE } from "./words"

const LESSON =
  "These years were used before: our own system was judged on them. So this is a lesson and not a test."

export function FinalYears({
  desk,
  session,
  current,
  name,
  canLock,
}: {
  desk: Desk
  session: Session
  current: string
  name: string
  /** It has traded, and its result is on the screen. */
  canLock: boolean
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const years = spanOf(desk, "final")
  const { locked, kept } = session
  const { pack } = desk
  return (
    <Panel
      id="final"
      title={`The final years, ${years}`}
      headingRef={heading}
      className="scroll-mt-28"
    >
      {locked === null ? (
        <Closed
          key={current}
          years={years}
          name={name}
          published={isPublished(read(current, pack), pack.ours)}
          kept={kept}
          canLock={canLock}
          onLock={() => {
            lock(current)
            // The button is gone after this, so the focus goes to the part that opened.
            heading.current?.focus()
          }}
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
  published,
  kept,
  canLock,
  onLock,
}: {
  years: string
  name: string
  /** The main page shows the final result of this very system. */
  published: boolean
  kept: boolean
  canLock: boolean
  onLock: () => void
}) {
  const [sure, setSure] = useState<boolean | null>(null)
  const question = useRef<HTMLParagraphElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  // Follow the visitor's own press, and nothing else.
  useEffect(() => {
    if (sure) question.current?.focus()
    if (sure === false) opener.current?.focus()
  }, [sure])
  return (
    <div className="mt-1 max-w-[46rem] text-base leading-5.5">
      <p>
        Lock one system to open these years for it. You can do this once in this
        tab, and there is no way back: every later try is marked as made after
        looking.
      </p>
      {!kept && <p className="mt-2">{NO_STORAGE}</p>}
      <p className="mt-2 text-muted-foreground">
        {published
          ? "The main page already shows the final result of this system, so you may know it. "
          : "The main page shows final results for our own system, for others close to it and for textbook rules, so you may know part of the answer. "}
        {LESSON}
      </p>
      {sure ? (
        <div className="mt-4">
          <p ref={question} tabIndex={-1} className="outline-none">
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
          ref={opener}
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
      <div className="mt-4 grid gap-x-8 gap-y-5 roomy:grid-cols-[25rem_1fr]">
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
