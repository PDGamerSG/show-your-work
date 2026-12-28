import { VoteShape } from "@/components/marks"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { percent, signedMoney, signedPercent } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { ShockFile } from "./data"
import { ORDER } from "./data"
import { PercentField } from "./percent-field"
import { setDollar, setOne, type Changes, type Settings } from "./settings"
import { daysThisLarge, dollarMove, net, type Day, type Step } from "./sums"
import { howOften, nameOf } from "./words"

/** A full bar is what one position should lose in its own jump, or the largest bar here. */
const FULL = 0.02

const columns =
  "split:grid-cols-[7.5rem_minmax(8rem,1fr)_5.25rem_7.5rem_5.5rem_minmax(8rem,1fr)_6rem]"

function Bar({ share, scale }: { share: number; scale: number }) {
  const width = `${Math.min(1, Math.abs(share) / scale) * 50}%`
  return (
    <span aria-hidden="true" className="relative block h-3 w-full">
      <span className="absolute -inset-y-1 left-1/2 w-px bg-pencil" />
      <span
        className={cn(
          "absolute inset-y-0",
          share > 0 ? "left-1/2 bg-for" : "right-1/2 bg-against"
        )}
        style={{ width }}
      />
    </span>
  )
}

function Row({
  code,
  move,
  days,
  position,
  sideWord,
  loss,
  balance,
  scale,
  stop,
  strong,
  drag,
  commit,
}: {
  code: string
  move: number
  days: string
  position: number
  sideWord: string
  loss: number
  balance: number
  scale: number
  stop: { text: string; past?: boolean }
  strong?: boolean
  drag: (percent: number) => void
  commit: (percent: number) => void
}) {
  const name = nameOf(code)
  return (
    <li
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_5.25rem] items-center gap-x-3 border-t border-border py-2 split:py-0.5",
        columns,
        strong && "border-b split:mb-0"
      )}
    >
      <p className="text-base leading-5 font-medium max-split:order-1">
        {name}
        {strong && (
          <span className="block text-sm leading-4 font-normal text-muted-foreground">
            sets all nine
          </span>
        )}
      </p>
      <div className="px-3 max-split:order-3">
        <Slider
          label={`Move of ${name === "The dollar" ? "the dollar" : `the ${name}`}`}
          valueText={signedPercent(move)}
          min={-20}
          max={20}
          step={0.1}
          largeStep={1}
          value={Math.max(-20, Math.min(20, Math.round(move * 1000) / 10))}
          onValueChange={drag}
          onValueCommitted={commit}
        />
      </div>
      <div className="max-split:order-4">
        <PercentField
          label={`${name}, move in percent`}
          value={move}
          change={commit}
        />
      </div>
      <p className="text-sm leading-4.5 text-muted-foreground tabular-nums max-split:order-5 max-split:col-span-2">
        {move ? days : "No move"}
      </p>
      <p
        className={cn(
          "flex items-center gap-1.5 text-base leading-5 tabular-nums max-split:order-2 max-split:justify-end max-split:whitespace-nowrap",
          position ? "" : "text-muted-foreground"
        )}
      >
        {position ? (
          <>
            <VoteShape
              value={position}
              className={cn(
                "size-3",
                position > 0 ? "text-for" : "text-against"
              )}
            />
            <span className="sr-only">{sideWord}</span>
            {percent(Math.abs(position))}
          </>
        ) : (
          sideWord
        )}
      </p>
      <div
        className={cn(
          "grid grid-cols-[1fr_5.5rem] items-center gap-3 max-split:order-6 max-split:col-span-2 max-split:mt-1 max-split:grid-cols-[1fr_5.25rem]",
          !position && !strong && "max-split:hidden"
        )}
      >
        <Bar share={loss / balance} scale={scale} />
        <span
          className={cn(
            "text-right text-base tabular-nums",
            loss > 0 && "text-for",
            loss < 0 && "text-against",
            !position && "text-muted-foreground",
            strong && "font-semibold"
          )}
        >
          {position || strong ? signedMoney(loss) : "None"}
        </span>
      </div>
      <p
        className={cn(
          "text-sm leading-4.5 tabular-nums max-split:order-7 max-split:col-span-2",
          !stop.text && "max-split:hidden",
          stop.past ? "font-semibold text-against" : "text-muted-foreground"
        )}
      >
        {stop.text}
      </p>
    </li>
  )
}

function stopText(day: Day, step: Step, j: number) {
  if (day.weight[j]) {
    if (day.order[j] === ORDER.close) return { text: "Already being closed" }
    if (step.past[j]) return { text: "✕ Past its stop", past: true }
    return { text: `Stop at ${signedPercent(day.stop[j])}` }
  }
  if (day.opening[j])
    return { text: `${day.opening[j] > 0 ? "Buys" : "Sells"} at next fixing` }
  return { text: "" }
}

export function Blotter({
  file,
  settings,
  day,
  moves,
  step,
  drag,
  commit,
}: {
  file: ShockFile
  settings: Settings
  day: Day
  moves: number[]
  step: Step
  drag: (changes: Changes) => void
  commit: (changes: Changes) => void
}) {
  const { history } = file
  const scale = Math.max(
    FULL,
    ...[step.total, ...step.change].map((c) => Math.abs(c / day.balance))
  )
  const dollar = dollarMove(moves)
  const often = (code: string, move: number) =>
    howOften(daysThisLarge(history, code, move), history)
  const same = { balance: day.balance, scale }
  const heads = [
    "",
    "Move at the next fixing",
    "",
    "This large or larger",
    "Position",
    "Gain or loss",
    "Stop",
  ]
  return (
    <section aria-labelledby="blotter">
      <div className="flex items-start justify-between gap-4">
        <h2 id="blotter" className="text-lg leading-6">
          Move the prices
        </h2>
        <Button
          variant="outline"
          className="-mt-2 min-h-10 px-3 font-medium"
          disabled={!moves.some(Boolean)}
          onClick={() => commit(setDollar(file, 0))}
        >
          Set all to zero
        </Button>
      </div>
      <p className="mt-1 max-w-[46rem] text-sm leading-5 text-muted-foreground">
        A dollar move of +5% here takes 5% off the dollar price of all nine
        currencies. A bar at its longest is a loss or gain of {percent(scale)}{" "}
        of the balance.
      </p>
      <div
        aria-hidden="true"
        className={cn(
          "mt-3 hidden gap-x-3 pb-1 text-sm leading-4.5 text-muted-foreground split:grid split:items-end",
          columns
        )}
      >
        {heads.map((head, i) => (
          <span key={i}>{head}</span>
        ))}
      </div>
      <ul className="max-split:mt-3">
        <Row
          {...same}
          strong
          code="USD"
          move={dollar}
          days={often("USD", dollar)}
          position={-net(day)}
          sideWord={
            net(day) < 0
              ? "Dollars bought, net"
              : net(day) > 0
                ? "Dollars sold, net"
                : "None, net"
          }
          loss={step.total}
          stop={{ text: "All positions" }}
          drag={(p) => drag(setDollar(file, p))}
          commit={(p) => commit(setDollar(file, p))}
        />
        {file.currencies.map((code, j) => (
          <Row
            {...same}
            key={code}
            code={code}
            move={moves[j]}
            days={often(code, moves[j])}
            position={day.weight[j]}
            sideWord={
              day.weight[j] > 0 ? "Bought" : day.weight[j] < 0 ? "Sold" : "None"
            }
            loss={step.change[j]}
            stop={stopText(day, step, j)}
            drag={(p) => drag(setOne(settings, code, p))}
            commit={(p) => commit(setOne(settings, code, p))}
          />
        ))}
      </ul>
    </section>
  )
}
