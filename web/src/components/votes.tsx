import { useState } from "react"
import { actionColour, VoteShape } from "@/components/marks"
import { Part } from "@/components/section"
import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { FACTORS, voteWord } from "@/lib/day"
import type { DayDecision } from "@/lib/types"
import { cn } from "@/lib/utils"
import { changeVote, choices, LEVELS, newTrade, voteReason } from "@/lib/votes"

const signed = (net: number) =>
  net > 0 ? "+" + net : String(net).replace("-", "−")

export function Votes({ decision }: { decision: DayDecision }) {
  const [votes, setVotes] = useState(decision.votes)
  const net = votes.reduce((total, value) => total + value, 0)
  const changed = votes.some((vote, i) => vote !== decision.votes[i])
  const threshold = LEVELS.decision.enter_votes

  return (
    <Part title="Change a vote">
      <p className="mb-4 max-w-[42rem]">
        Try another vote. The readings and reasons stay as recorded. We do not
        work out size or the risk check again.
      </p>
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-y border-foreground/30 bg-background py-2">
        <p
          role="status"
          aria-atomic="true"
          className={cn(
            "font-heading text-base leading-snug font-bold sm:text-xl",
            changed && "text-pen"
          )}
        >
          {changed ? "Your net vote" : "Net vote"} {signed(net)}. For a new
          trade, {newTrade(net)}.
        </p>
        <Button
          variant="outline"
          className="px-2"
          disabled={!changed}
          onClick={() => setVotes(decision.votes)}
        >
          Put them back
        </Button>
      </div>
      <ul className="border-b border-foreground/30">
        {FACTORS.map((factor, i) => {
          const original = decision.votes[i]
          const edited = votes[i] !== original
          const options = choices(votes, i)
          return (
            <li
              key={factor.id}
              className="grid items-center gap-x-5 gap-y-2 border-b border-border py-4 leading-snug last:border-b-0 md:grid-cols-[9rem_1fr_auto]"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 md:block">
                <strong className="font-heading">{factor.name}</strong>
                <span
                  className={cn(
                    "flex items-center gap-1.5 text-base font-bold",
                    actionColour(original)
                  )}
                >
                  <VoteShape value={original} />
                  {voteWord(original)}
                </span>
                <span className="mt-1 block w-full text-base text-muted-foreground">
                  {factor.question}
                </span>
              </div>
              <div>
                <p>{decision.readings[i]}</p>
                <p className="mt-1 text-base text-muted-foreground">
                  {voteReason(decision, i)}
                </p>
              </div>
              <div className="md:w-64">
                <ToggleGroup
                  variant="outline"
                  spacing={1}
                  aria-label={factor.name + " vote"}
                  value={[String(votes[i])]}
                  onValueChange={(value) => {
                    if (value.length)
                      setVotes(changeVote(votes, i, Number(value[0])))
                  }}
                >
                  {options.map((value) => (
                    <ToggleGroupItem
                      key={value}
                      value={String(value)}
                      disabled={options.length === 1}
                      className={cn(
                        "scroll-mt-28 px-2",
                        edited && "aria-pressed:bg-pen"
                      )}
                    >
                      <VoteShape value={value} />
                      {voteWord(value)}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
                {edited && (
                  <p className="mt-1 text-base font-bold text-pen">
                    Changed from {voteWord(original)}
                  </p>
                )}
                {options.length === 1 && (
                  <p className="mt-1 text-base text-muted-foreground">
                    Give Carry a vote first.
                  </p>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 max-w-[42rem] text-base leading-6 text-muted-foreground">
        A new trade needs +{threshold} to buy or −{threshold} to sell. An open
        trade can stay with fewer votes. Storm can only cancel Carry or have no
        view.
      </p>
      <p className="mt-2 text-base text-muted-foreground">
        Vote changes · looked at after the result.
      </p>
    </Part>
  )
}
