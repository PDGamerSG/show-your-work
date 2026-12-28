import type { CSSProperties, ReactNode } from "react"
import { ChoosingWell } from "@/components/choosing"
import { KnownFactors } from "@/components/known-factors"
import { Part, Section } from "@/components/section"
import { Await, Nothing } from "@/components/states"
import { load } from "@/lib/data"
import { coinNote, growthNote, headline } from "@/lib/dollar"
import { count, date, percent } from "@/lib/format"
import type { Dollar as Facts, Period } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"

// Stripes, so the two parts differ without the colour.
const STRIPES: CSSProperties = {
  backgroundImage:
    "repeating-linear-gradient(135deg, var(--pencil) 0 3px, var(--background) 3px 8px)",
}

export function Dollar({ period }: { period: Period }) {
  const facts = useData(`dollar/${period}`, () => load.dollar(period))
  const share = facts.status === "ready" ? facts.data.share : null
  return (
    <Section
      id="dollar"
      lines={[3, 2]}
      title={headline(share)}
      intro={
        <p>
          Nine currencies look like nine chances. But the dollar is on the other
          side of every trade, so they can all win or lose together.
        </p>
      }
    >
      <Await from={facts} what="the dollar bet" height={[2978, 2012]}>
        {(d) =>
          d.share === null ? (
            <Nothing title="No bets to compare">
              No position was held in this period.
            </Nothing>
          ) : (
            <>
              <Shares d={d} share={d.share} />
              <ChoosingWell period={period} />
              <KnownFactors period={period} />
              <ByCount groups={d.by_count} />
              <AllAtOnce d={d} />
            </>
          )
        }
      </Await>
    </Section>
  )
}

function Shares({ d, share }: { d: Facts; share: number }) {
  return (
    <div className="max-w-4xl">
      <dl className="grid grid-cols-2 gap-x-5 sm:gap-x-8">
        <Figure
          name="Our trades"
          value={share}
          note={`likely between ${percent(d.low, 0)} and ${percent(d.high, 0)}`}
        />
        <Figure
          name="If a coin picked buy or sell"
          value={d.random_share}
          note={`the middle of ${count(d.random_tries)} tries`}
        />
      </dl>

      <div aria-hidden="true" className="relative mt-8 h-12">
        <div className="flex h-full border-2 border-foreground">
          <div className="bg-series" style={{ width: `${share * 100}%` }} />
          <div className="flex-1" style={STRIPES} />
        </div>
        {d.random_share !== null && (
          <span
            className="absolute -inset-y-2.5 w-1.5 -translate-x-1/2 border-x-2 border-background bg-foreground"
            style={{ left: `${d.random_share * 100}%` }}
          />
        )}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-8 gap-y-1 leading-snug">
        <Key swatch={<span className="block size-4 bg-series" />}>
          The dollar, {percent(share, 0)}
        </Key>
        <Key
          swatch={
            <span
              className="block size-4 border border-pencil"
              style={STRIPES}
            />
          }
        >
          Everything else, {percent(1 - share, 0)}
        </Key>
        {d.random_share !== null && (
          <Key swatch={<span className="mx-1.5 block h-5 w-1 bg-foreground" />}>
            Where a coin would put the line, {percent(d.random_share, 0)}
          </Key>
        )}
      </ul>
      <p className="mt-5 max-w-[42rem]">{coinNote(d)}</p>
      <p className="mt-2 max-w-[42rem] text-base leading-6 text-muted-foreground">
        The dollar bet is measured with a basket of all nine currencies in equal
        parts. Ups and downs are squared daily profits from prices (variance).
      </p>
    </div>
  )
}

function Figure({
  name,
  value,
  note,
}: {
  name: string
  value: number | null
  note: string
}) {
  return (
    <div className="flex flex-col">
      <dt className="leading-snug font-bold">{name}</dt>
      <dd className="mt-auto">
        <span className="block font-heading text-4xl leading-tight font-bold sm:text-5xl">
          {percent(value, 0)}
        </span>
        <span className="block text-base leading-snug text-muted-foreground">
          {note}
        </span>
      </dd>
    </div>
  )
}

function Key({ swatch, children }: { swatch: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <span aria-hidden="true" className="shrink-0">
        {swatch}
      </span>
      <span>{children}</span>
    </li>
  )
}

/** One column for each number of open positions. The numbers under it are a real table. */
function ByCount({ groups }: { groups: Facts["by_count"] }) {
  const cell = "p-0 text-center font-mono text-sm sm:text-base"
  const label = "pr-2 text-left text-base leading-tight font-normal"
  return (
    <Part title="Do more currencies mean more separate bets?">
      <p className="max-w-[42rem]">{growthNote(groups)}</p>
      <table className="mt-5 w-full max-w-3xl table-fixed border-collapse">
        <caption className="sr-only">
          Usual share of the risk that is the dollar bet, by number of open
          positions
        </caption>
        <colgroup>
          <col className="w-16 sm:w-24" />
          <col span={groups.length} />
        </colgroup>
        <tbody>
          <tr>
            <th scope="row" className={cn(label, "align-bottom")}>
              Dollar<span className="sm:hidden">, %</span>
              <span className="hidden sm:inline"> share</span>
            </th>
            {groups.map((g) => (
              <td key={g.positions} className={cn(cell, "px-0.5 sm:px-2")}>
                {percent(g.share, 0).replace("%", "")}
                <span className="hidden sm:inline">%</span>
                <span
                  aria-hidden="true"
                  className="mt-1 flex h-36 flex-col border border-foreground sm:h-44"
                >
                  <span className="flex-1" style={STRIPES} />
                  <span
                    className="bg-series"
                    style={{ height: `${g.share * 100}%` }}
                  />
                </span>
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className={cn(label, "pt-2 font-bold")}>
              Open
            </th>
            {groups.map((g) => (
              <td key={g.positions} className={cn(cell, "pt-2 font-bold")}>
                {g.positions}
              </td>
            ))}
          </tr>
          <tr className="text-muted-foreground">
            <th scope="row" className={label}>
              Days
            </th>
            {groups.map((g) => (
              <td key={g.positions} className={cn(cell, "text-xs")}>
                {g.days}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </Part>
  )
}

function AllAtOnce({ d }: { d: Facts }) {
  return (
    <Part title="If everything jumped at once">
      <p className="max-w-[42rem]">
        Each trade is sized on its own for a sudden jump. Together they can lose
        more. If every open position had made its worst assumed jump against us
        at the same fixing, the most we could have lost is{" "}
        <strong>{percent(d.all_jump_loss)} of the balance</strong>, on{" "}
        {date(d.all_jump_date)}. That would be extreme, and no limit in our
        rules covers it. We held at least one position on{" "}
        {percent(d.days_held, 0)} of days.
      </p>
    </Part>
  )
}
