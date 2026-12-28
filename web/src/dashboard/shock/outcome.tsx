import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { signedMoney, signedPercent } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Day, Step } from "./sums"

const tone = (x: number) =>
  Math.round(x) > 0 ? "text-for" : Math.round(x) < 0 ? "text-against" : ""

function Amount({
  title,
  amount,
  share,
  small,
}: {
  title: string
  amount: number
  share: number
  small?: boolean
}) {
  return (
    <div className="min-w-0">
      <p className="text-sm leading-5 text-muted-foreground">{title}</p>
      <p
        className={cn(
          "font-semibold tracking-tight tabular-nums",
          small ? "text-xl leading-7" : "text-2xl leading-8 sm:text-[2rem]",
          tone(amount)
        )}
      >
        {signedMoney(amount)}{" "}
        <span className="text-base font-medium tracking-normal max-sm:block max-sm:leading-5">
          {signedPercent(share, 2)}
        </span>
      </p>
    </div>
  )
}

export const StopNote = ({ className }: { className?: string }) => (
  <p className={cn("text-sm leading-5", className)}>
    <strong>A stop does not promise a price.</strong>{" "}
    <span className="text-muted-foreground">
      There is one price a day, the fixing. The rules see a stop at one fixing
      and fill it at the next. So a stop cannot avoid the first move, and a
      second move still hits what is being closed.
    </span>
  </p>
)

/** The answer. On a phone it stays in view while the sliders move below it. */
export function Outcome({
  day,
  steps: [first, second],
  again,
  setAgain,
}: {
  day: Day
  steps: [Step, Step]
  again: boolean
  setAgain: (again: boolean) => void
}) {
  const both = second.balance - day.balance
  return (
    <section
      aria-label="The damage"
      className="sticky top-(--bar) z-20 border-y border-border bg-panel px-4 py-3 sm:px-5 split:static split:border-b-0 split:py-4 [@media(max-height:30rem)]:static"
    >
      <div className="grid grid-cols-2 items-end gap-x-4 gap-y-2 sm:grid-cols-[repeat(2,15.5rem)_auto] sm:justify-start roomy:grid-cols-[repeat(2,16rem)_auto_minmax(0,1fr)] roomy:gap-x-8">
        <Amount
          title="At the next fixing"
          amount={first.total}
          share={first.total / day.balance}
        />
        <Amount
          title="After the second fixing"
          amount={both}
          share={both / day.balance}
        />
        <div className="max-split:col-span-full">
          <p
            id="second-move"
            className="mb-1 text-sm leading-5 text-muted-foreground max-sm:sr-only"
          >
            At the second fixing the prices
          </p>
          <ToggleGroup
            variant="outline"
            spacing={0}
            aria-labelledby="second-move"
            className="max-sm:w-full"
            value={[again ? "same" : "none"]}
            onValueChange={([value]) => value && setAgain(value === "same")}
          >
            <ToggleGroupItem value="same" className="px-3! max-sm:grow">
              Move the same again
            </ToggleGroupItem>
            <ToggleGroupItem value="none" className="px-3! max-sm:grow">
              Stay there
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
        <StopNote className="max-w-[34rem] max-roomy:hidden" />
      </div>
    </section>
  )
}
