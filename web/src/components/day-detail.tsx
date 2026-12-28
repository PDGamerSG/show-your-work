import { useState } from "react"
import { actionColour, actionValue, VoteShape } from "@/components/marks"
import { Mark, Overrule, type Override } from "@/components/overrule"
import { Part } from "@/components/section"
import { Button } from "@/components/ui/button"
import { Votes } from "@/components/votes"
import {
  AHEAD,
  CURRENCY_NAMES,
  gateText,
  orderText,
  outcome,
  sizeText,
  splitSentence,
} from "@/lib/day"
import { date, percent, signedPercent } from "@/lib/format"
import type { DayDecision } from "@/lib/types"
import { cn } from "@/lib/utils"
import { LEVELS } from "@/lib/votes"

export function Decision({
  decision,
  day,
  note,
  sizeFactor,
  onFollow,
  override,
  onOverride,
}: {
  decision: DayDecision
  day: string
  note: string | undefined
  sizeFactor: number | null
  onFollow: (() => void) | undefined
  override: Override | undefined
  onOverride: (value: Override | null) => void
}) {
  const { answer, reason } = splitSentence(decision.sentence)
  const value = actionValue(decision.action)
  const [justMarked, setJustMarked] = useState(false)
  return (
    <article
      id="day-detail"
      tabIndex={-1}
      aria-label={`Decision for ${CURRENCY_NAMES[decision.currency] ?? decision.currency}, ${date(day)}`}
      className="mt-10"
    >
      <p className="mb-1 text-muted-foreground">On that day the system said</p>
      <h3 className="text-4xl leading-[1.1] font-extrabold sm:text-[3.25rem]">
        <VoteShape
          value={value}
          className={cn(
            "mr-3 size-[0.72em] align-[-0.04em]",
            actionColour(value)
          )}
        />
        {answer}
      </h3>
      {reason && (
        <p className="mt-4 max-w-[44rem] text-[1.375rem] leading-[1.55] sm:text-2xl sm:leading-[1.5]">
          <span className="marker">{reason}</span>
        </p>
      )}
      {note && (
        <p className="mt-4 max-w-[42rem] text-muted-foreground">{note}</p>
      )}
      <p className="mt-4 max-w-[42rem]">
        We close when the net vote reaches {LEVELS.decision.exit_votes} or turns
        against the trade. We also close if the price hits the stop,{" "}
        {LEVELS.sizing.stop_sigmas} normal daily moves from the opening price.
        We close at the next daily price.
      </p>
      <p className="mt-4 text-base leading-6 text-muted-foreground">
        Uses only what was published by {date(day)}. Record{" "}
        <span className="font-mono">
          {day}-{decision.currency}
        </span>
      </p>
      {onFollow && (
        <p className="mt-4">
          <a
            className="inline-flex min-h-11 items-center"
            href="#trade"
            onClick={onFollow}
          >
            Follow this trade from start to finish
          </a>
        </p>
      )}

      {override && (
        <Mark
          override={override}
          system={decision.action}
          takeFocus={justMarked}
          onRemove={() => onOverride(null)}
        />
      )}

      <Votes decision={decision} />

      <Part title="What would have changed it">
        <p className="max-w-[42rem]">
          {decision.flip || "Nothing is recorded for this day."}
        </p>
        <p className="mt-1 text-base leading-6 text-muted-foreground">
          The risk check would still have the last word, and the market would
          not have changed.
        </p>
      </Part>

      <Risk decision={decision} sizeFactor={sizeFactor} />
      <Outcome decision={decision} />
      {!override && (
        <Overrule
          system={decision.action}
          onSave={(value) => {
            setJustMarked(true)
            onOverride(value)
          }}
        />
      )}
    </article>
  )
}

function Risk({
  decision,
  sizeFactor,
}: {
  decision: DayDecision
  sizeFactor: number | null
}) {
  const out = !decision.weight
  return (
    <Part title="Recorded risk check">
      <p className="max-w-[42rem]">
        <strong>{gateText(decision.gate, decision.order)}</strong>{" "}
        {orderText(decision.order)}.
      </p>
      {out ? (
        <p className="mt-1 max-w-[42rem]">
          {decision.order === "close"
            ? "The position stays open until then, so it can still gain or lose. After that, nothing is at risk."
            : "No money was put at risk, so the planned loss and the stress loss are both zero."}
        </p>
      ) : (
        <dl className="mt-4 grid max-w-3xl gap-x-8 gap-y-5 sm:grid-cols-3">
          <Fact name="Size" value={percent(Math.abs(decision.weight ?? 0))}>
            {sizeText(decision)}
          </Fact>
          <Fact name="Planned loss" value={percent(decision.planned_loss, 2)}>
            of the balance, if the stop works
          </Fact>
          <Fact name="Stress loss" value={percent(decision.stress_loss, 2)}>
            of the balance, if the price jumps past the stop
          </Fact>
        </dl>
      )}
      {sizeFactor !== null && sizeFactor < 1 && (
        <p className="mt-3 max-w-[42rem]">
          {sizeFactor === 0
            ? "Trading was paused that day after a large fall."
            : `Sizes were cut to ${percent(sizeFactor, 0)} that day after a fall.`}
        </p>
      )}
    </Part>
  )
}

function Fact({
  name,
  value,
  children,
}: {
  name: string
  value: string
  children: React.ReactNode
}) {
  return (
    <div>
      <dt className="font-bold">{name}</dt>
      <dd>
        <span className="block font-heading text-3xl leading-tight font-bold">
          {value}
        </span>
        <span className="block text-base leading-snug text-muted-foreground">
          {children}
        </span>
      </dd>
    </div>
  )
}

/** The button that opened this is gone, so the focus moves to what it opened. */
const focusOnce = (element: HTMLElement | null) => element?.focus()

function Outcome({ decision }: { decision: DayDecision }) {
  const [open, setOpen] = useState(false)
  const { headline, note } = outcome(decision)
  return (
    <Part title="What happened next">
      {open ? (
        <div
          ref={focusOnce}
          tabIndex={-1}
          className="max-w-[42rem] outline-none"
        >
          <p className="font-heading text-2xl font-bold">
            {headline}{" "}
            {decision.next_20 !== null && (
              <span className="whitespace-nowrap">
                {signedPercent(decision.next_20)}
              </span>
            )}
          </p>
          <p className="mt-1">
            {decision.next_20 !== null &&
              `Over the next ${AHEAD} trading days against the dollar. `}
            {note}
          </p>
        </div>
      ) : (
        <>
          <p className="mb-3 max-w-[42rem]">
            See how the price moved against the dollar. This does not measure
            trade profit.
          </p>
          <Button variant="outline" onClick={() => setOpen(true)}>
            Show what happened next
          </Button>
        </>
      )}
    </Part>
  )
}
