import { useState } from "react"
import { actionColour, actionValue, VoteShape } from "@/components/marks"
import { Part, Section } from "@/components/section"
import { Await, Nothing } from "@/components/states"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { direction, drawRounds, type Pick } from "@/lib/calls"
import { load } from "@/lib/data"
import { ACTIONS, CURRENCY_NAMES, FACTORS, gateText } from "@/lib/day"
import { date, percent } from "@/lib/format"
import type { CallPool, Period } from "@/lib/types"
import { useData } from "@/lib/use-data"

const focus = (element: HTMLElement | null) => element?.focus()

export function Calls({ period }: { period: Period }) {
  const data = useData(`calls/${period}`, () => load.calls(period))
  return (
    <Section
      id="calls"
      title="Your call first"
      intro={
        <p>
          Five past days. We hid the dates and currencies. Would you buy, sell
          or stay out against the dollar?
        </p>
      }
      notes={[
        ["Period", period === "final" ? "Final test" : "Practice"],
        ["Days picked by", "a fixed seed"],
      ]}
    >
      <Await from={data} what="the five calls" height={520}>
        {(pool) => <Game key={period} period={period} pool={pool} />}
      </Await>
      <p className="mt-4 max-w-[42rem] text-base leading-6 text-muted-foreground">
        We drew two openings, two decisions to stay out and one refusal by the
        risk check. We picked by kind, without using the price move. No position
        was already open in that currency. These calls were looked at after the
        result.
      </p>
    </Section>
  )
}

function Game({ period, pool }: { period: Period; pool: CallPool }) {
  const [seed, setSeed] = useState(pool.seed)
  const [picks, setPicks] = useState<Pick[]>([])
  const [round, setRound] = useState(0)
  const rounds = drawRounds(pool, seed)
  const chosen = picks[round]
  if (!rounds.length)
    return (
      <Nothing title="Too few days">
        There are not enough different dates for five calls.
      </Nothing>
    )

  if (round === rounds.length)
    return (
      <div ref={focus} tabIndex={-1} className="max-w-[42rem] outline-none">
        <h3 className="text-2xl">Who called the direction?</h3>
        <p className="mt-2">
          STAY OUT means no bet. It counts as neither right nor wrong. The coin
          picked BUY or SELL each time.
        </p>
        <Table className="mt-4 [&_td]:px-1 [&_td]:py-2 [&_th]:px-1">
          <TableHeader>
            <TableRow>
              <TableHead>Round</TableHead>
              <TableHead>You</TableHead>
              <TableHead>System</TableHead>
              <TableHead>Coin</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rounds.map(({ day, coin }, i) => (
              <TableRow key={day.date}>
                <TableHead scope="row">{i + 1}</TableHead>
                <TableCell className="font-bold text-pen">
                  {direction(picks[i], day.next_20)}
                </TableCell>
                <TableCell>{direction(day.action, day.next_20)}</TableCell>
                <TableCell>{direction(coin, day.next_20)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="mt-4 font-heading text-xl font-bold">
          Five rounds cannot tell you, the system and a coin apart.
        </p>
        <BothPeriods period={period} pool={pool} />
        <Button
          className="mt-5"
          onClick={() => {
            setPicks([])
            setRound(0)
            setSeed(seed + 1)
          }}
        >
          Five more
        </Button>
      </div>
    )

  const { day } = rounds[round]
  return (
    <div key={round} className="max-w-[44rem]">
      <h3
        tabIndex={-1}
        ref={round > 0 || seed !== pool.seed ? focus : undefined}
        className="text-2xl outline-none"
      >
        Round {round + 1} of {rounds.length}
      </h3>
      <dl className="mt-4 border-t border-foreground/30">
        {FACTORS.map((factor, i) => (
          <div
            className="grid grid-cols-[4rem_1fr] gap-3 border-b border-border py-3 leading-snug sm:grid-cols-[6rem_1fr]"
            key={factor.id}
          >
            <dt className="font-bold">{factor.name}</dt>
            <dd>{day.readings[i]}</dd>
          </div>
        ))}
      </dl>
      {!chosen ? (
        <>
          <p className="mt-5">
            Which way did you expect the price to move over the next{" "}
            {pool.ahead} trading days?
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {ACTIONS.map((action) => (
              <Button
                key={action}
                variant="outline"
                className="px-3"
                onClick={() => setPicks([...picks, action])}
              >
                <VoteShape
                  value={actionValue(action)}
                  className={actionColour(actionValue(action))}
                />
                {action}
              </Button>
            ))}
            <Button
              variant="link"
              onClick={() => setPicks([...picks, "Show me"])}
            >
              Show me
            </Button>
          </div>
          <p className="mt-2 text-base text-muted-foreground">
            BUY means up. SELL means down. STAY OUT means no bet.
          </p>
        </>
      ) : (
        <div ref={focus} tabIndex={-1} className="mt-5 outline-none">
          {chosen !== "Show me" && (
            <p className="font-bold text-pen">You chose {chosen}.</p>
          )}
          <p className="mt-1 font-heading text-2xl font-bold">
            The system chose {day.action}.
          </p>
          {day.gate !== "OK" && (
            <p className="mt-2">
              <span className="marker">
                {day.action === "STAY OUT" &&
                  "The risk check refused the trade. "}
                {gateText(day.gate)}
              </span>
            </p>
          )}
          <p className="mt-4">
            {day.next_20 === 0 ? (
              "The price ended level"
            ) : (
              <>
                The price {day.next_20 > 0 ? "rose" : "fell"}{" "}
                <strong>{percent(Math.abs(day.next_20), 2)}</strong>
              </>
            )}{" "}
            against the dollar over the next {pool.ahead} trading days.
          </p>
          <p className="mt-1 font-bold">
            {date(day.date)} · {CURRENCY_NAMES[day.currency]} ({day.currency})
          </p>
          <p className="mt-1 text-base text-muted-foreground">
            This price move does not measure a trade’s profit.
          </p>
          <Button className="mt-4" onClick={() => setRound(round + 1)}>
            {round + 1 === rounds.length ? "Compare the calls" : "Next round"}
          </Button>
        </div>
      )}
    </div>
  )
}

function BothPeriods({ period, pool }: { period: Period; pool: CallPool }) {
  const other = period === "final" ? "development" : "final"
  const data = useData(`calls/${other}`, () => load.calls(other))
  return (
    <Await from={data} what="both periods" height={150}>
      {(second) => {
        const practice = period === "development" ? pool : second
        const final = period === "final" ? pool : second
        if (!practice.trades || !final.trades) return null
        return (
          <Part className="mt-6" title="Across both periods">
            <p>
              After an opening decision, how often did the price move that way
              over {pool.ahead} trading days?
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-4">
              {[practice, final].map((entry, i) => (
                <div key={i}>
                  <dt>{i === 0 ? "Practice" : "Final test"}</dt>
                  <dd>
                    <strong className="block font-heading text-2xl">
                      {percent(entry.hits / entry.trades)}
                    </strong>
                    {entry.hits} of {entry.trades} trades
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-base text-muted-foreground">
              We counted every opening with a known move. Some days overlap and
              all trades share the dollar. Direction alone cannot tell us a
              trade’s profit.
            </p>
          </Part>
        )
      }}
    </Await>
  )
}
