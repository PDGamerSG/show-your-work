import { useState } from "react"
import { Nothing } from "@/components/states"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { plural, signedPercent } from "@/lib/format"
import type { Delay } from "@/lib/types"
import { cn } from "@/lib/utils"

function delay(step: Delay) {
  if (step.first !== step.last)
    return `Average, ${step.first} to ${step.last} fixings late`
  return step.first === 0 ? "On time" : `${plural(step.first, "fixing")} late`
}

export function LateOrders({ steps }: { steps: Delay[] }) {
  const [selected, select] = useState("0")
  const current =
    steps.find((step) => String(step.first) === selected) ?? steps[0]
  if (!current)
    return (
      <Nothing title="No timing check">
        There are no delayed orders on file.
      </Nothing>
    )

  const singles = steps.filter((step) => step.first === step.last)
  const totals = singles.map((step) => step.total)
  const top = Math.max(0, ...totals)
  const span = top - Math.min(0, ...totals) || 1
  const height = (value: number) => `${(value / span) * 100}%`
  return (
    <div className="max-w-3xl">
      <p>
        Delaying the votes sent returns up and down, so luck could explain much
        of any one total. Stops still act on time.
      </p>
      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4">
        <p className="text-base">Fixings late</p>
        <p aria-live="polite" aria-atomic="true">
          {delay(current)}{" "}
          <strong className="font-heading text-2xl tabular-nums">
            {signedPercent(current.total)}
          </strong>
        </p>
      </div>
      <ToggleGroup
        aria-label="Total return by delay"
        spacing={0}
        value={[String(current.first)]}
        onValueChange={([value]) => value && select(value)}
        className="mt-3 w-full flex-wrap gap-y-3"
      >
        {steps.map((step) => (
          <ToggleGroupItem
            key={step.first}
            value={String(step.first)}
            aria-label={`${delay(step)}, ${signedPercent(step.total)}`}
            className={cn(
              "min-w-0 flex-col px-0! py-1 aria-pressed:font-bold motion-reduce:transition-none",
              step.first === step.last &&
                "aria-pressed:bg-muted aria-pressed:text-foreground",
              step.first !== step.last &&
                "w-1/2 border-y border-foreground/40 sm:flex-row"
            )}
            style={
              step.first === step.last
                ? { width: `${100 / singles.length}%` }
                : undefined
            }
          >
            {step.first === step.last ? (
              <>
                <span aria-hidden="true" className="relative block h-24 w-full">
                  <span
                    className="absolute left-0 h-px w-full bg-current"
                    style={{ top: height(top) }}
                  />
                  <span
                    className="absolute left-1/2 w-1/2 -translate-x-1/2 bg-foreground"
                    style={{
                      top: height(top - Math.max(0, step.total)),
                      height: height(Math.abs(step.total)),
                    }}
                  />
                </span>
                <span
                  className={cn(
                    "w-full",
                    step === current && "bg-foreground text-background"
                  )}
                >
                  {step.first}
                </span>
                <span className="hidden font-mono text-sm sm:inline">
                  {signedPercent(step.total)}
                </span>
              </>
            ) : (
              <>
                <span>
                  Average {step.first} to {step.last}
                </span>
                <span className="font-mono">{signedPercent(step.total)}</span>
              </>
            )}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}
