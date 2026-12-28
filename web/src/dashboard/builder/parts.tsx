import { Switch } from "@base-ui/react/switch"
import { useState, type ReactNode, type Ref } from "react"
import { Slider } from "@/components/ui/slider"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"
import { onGrid, RANGES } from "./settings"
import { SETTING_WORDS } from "./words"

/** One cell of the desk. Its edges are the gaps of the grid around it. */
export function Panel({
  id,
  title,
  aside,
  headingRef,
  className,
  children,
}: {
  id: string
  title: string
  /** To move the focus here when the content below is replaced. */
  headingRef?: Ref<HTMLHeadingElement>
  aside?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn("panel min-w-0 rounded-none border-0 p-4", className)}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2
          id={id}
          ref={headingRef}
          tabIndex={headingRef ? -1 : undefined}
          className="text-lg leading-6 outline-none"
        >
          {title}
        </h2>
        {aside && (
          <p className="text-base leading-6 text-muted-foreground">{aside}</p>
        )}
      </div>
      {children}
    </section>
  )
}

/** The name, the slider and the value in one line. A small tick shows our own setting. */
export function SliderRow({
  id,
  value,
  ours,
  max = RANGES[id].max,
  label,
  onChange,
}: {
  id: keyof typeof RANGES
  value: number
  ours: number
  max?: number
  /** A longer name for a screen reader. */
  label?: string
  onChange: (value: number) => void
}) {
  // While a finger moves, only the number here changes. The system runs when it lets go.
  const [draft, setDraft] = useState<number | null>(null)
  const { min, step } = RANGES[id]
  const { name, show } = SETTING_WORDS[id]
  const shown = draft ?? value
  return (
    <div className="pt-1.5 text-base leading-5">
      <div aria-hidden="true" className="flex justify-between gap-3">
        <span className="text-muted-foreground">{name}</span>
        <span className="font-medium whitespace-nowrap">{show(shown)}</span>
      </div>
      {/* The thumb is centred on the value, so the ends need room for half of it. */}
      <div className="px-3">
        <div className="relative">
          {ours >= min && ours <= max && max > min && (
            <span
              aria-hidden="true"
              className="absolute top-1/2 h-4 w-0.5 -translate-1/2 bg-noview"
              style={{ left: `${((ours - min) / (max - min)) * 100}%` }}
            />
          )}
          <Slider
            label={label ?? name}
            valueText={show(shown)}
            min={min}
            max={max}
            step={step}
            disabled={max <= min}
            value={shown}
            onValueChange={(x) => setDraft(onGrid(id, x, value))}
            onValueCommitted={(x) => {
              setDraft(null)
              onChange(onGrid(id, x, value))
            }}
          />
        </div>
      </div>
    </div>
  )
}

export function Options({
  label,
  value,
  options,
  onPick,
  className,
}: {
  label: string
  value: string
  options: { value: string; name: string }[]
  onPick: (value: string) => void
  className?: string
}) {
  return (
    <ToggleGroup
      variant="outline"
      aria-label={label}
      value={[value]}
      onValueChange={([next]) => next && onPick(String(next))}
      className={cn("grid w-full gap-1.5", className)}
    >
      {options.map((o) => (
        <ToggleGroupItem
          key={o.value}
          value={o.value}
          className="min-h-10 min-w-0 px-2 motion-reduce:transition-none"
        >
          {o.name}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

/** A whole row that switches one signal on or off. */
export function SwitchRow({
  name,
  about,
  on,
  onChange,
}: {
  name: string
  about: string
  on: boolean
  onChange: (on: boolean) => void
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2.5">
      <Switch.Root
        checked={on}
        onCheckedChange={onChange}
        className="mt-0.5 flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-noview p-0.5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none data-checked:border-foreground data-checked:bg-foreground"
      >
        <Switch.Thumb className="size-3.5 rounded-full bg-noview transition-transform motion-reduce:transition-none data-checked:translate-x-4 data-checked:bg-background" />
      </Switch.Root>
      <span className="min-w-0 text-base leading-5.5">
        <span className={cn("font-medium", !on && "text-muted-foreground")}>
          {name}
        </span>
        <span className="block text-muted-foreground">{about}</span>
      </span>
    </label>
  )
}
