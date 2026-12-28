import { Minus, Plus } from "lucide-react"
import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"
import type { Mix } from "./data"
import { shownParts, type Choice } from "./engine"

const STEP = 5

export function Options({
  label,
  value,
  options,
  disabled,
  onPick,
  className,
}: {
  label: string
  value: string
  options: { id: string; name: string }[]
  disabled?: boolean
  onPick: (id: string) => void
  className?: string
}) {
  return (
    <ToggleGroup
      variant="outline"
      aria-label={label}
      value={[value]}
      onValueChange={([id]) => id && onPick(id as string)}
      disabled={disabled}
      className={cn("grid w-full gap-1.5", className)}
    >
      {options.map((o) => (
        <ToggleGroupItem
          key={o.id}
          value={o.id}
          className="h-auto min-h-10 min-w-0 px-1.5 leading-4.5 whitespace-normal motion-reduce:transition-none"
        >
          {o.name}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

type Set = (changes: Record<string, string | null>) => void

export function Picker({
  mix,
  choice,
  set,
}: {
  mix: Mix
  choice: Choice
  set: Set
}) {
  const { way } = choice
  return (
    <section aria-labelledby="pick" className="p-4">
      <h2 id="pick" className="text-lg leading-6">
        Split the money
      </h2>
      <Options
        label="Ways to split"
        className="mt-3 grid-cols-2"
        value={way?.id ?? ""}
        options={mix.ways}
        onPick={(id) => set({ way: id, parts: null, year: null })}
      />
      <p className="mt-3 min-h-11 text-base leading-5.5 text-muted-foreground">
        {way
          ? `${choice.yearly ? way.about.replace("in practice", "so far") : way.about}.`
          : "You set the parts yourself."}
      </p>
      <Setting name="Fitted">
        <Options
          label="When the split is fitted"
          className="grid-cols-2"
          disabled={!way?.yearly}
          value={way?.yearly ? (choice.yearly ? "yearly" : "once") : ""}
          options={[
            { id: "once", name: "Once" },
            { id: "yearly", name: "Each January" },
          ]}
          onPick={(id) =>
            set({ fit: id === "yearly" ? "yearly" : null, year: null })
          }
        />
      </Setting>
      <Setting name="Reset">
        <Options
          label="When the money is reset to the split"
          className="grid-cols-2"
          value={choice.reset}
          options={[
            { id: "monthly", name: "Each month" },
            { id: "never", name: "Never" },
          ]}
          onPick={(id) => set({ reset: id === "never" ? "never" : null })}
        />
      </Setting>
      <p className="mt-3 min-h-11 text-base leading-5.5 text-muted-foreground">
        {!way
          ? choice.locked
            ? "You have seen the final years, so any new split is made after looking."
            : "The final years stay closed until you lock your split."
          : !way.yearly
            ? "This split uses no past results, so there is nothing to fit."
            : choice.yearly
              ? "Each January it is fitted again on all earlier years. In 2005 the parts are equal."
              : "It is fitted on practice, so its practice result had help. No final result was used to fit it."}
      </p>
    </section>
  )
}

function Setting({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="mt-2 grid grid-cols-[4.5rem_1fr] items-center gap-2">
      <span aria-hidden="true" className="text-base text-muted-foreground">
        {name}
      </span>
      {children}
    </div>
  )
}

/** One row for each account. A slider where there is room for it, and buttons on a phone. */
export function PartsPanel({
  mix,
  choice,
  change,
  set,
  children,
}: {
  mix: Mix
  choice: Choice
  change: (at: number, percent: number) => void
  set: Set
  /** The result in one line, for screens where the tables have scrolled away. */
  children: ReactNode
}) {
  const parts = shownParts(choice)
  const years = choice.yearly ? Object.keys(choice.way!.yearly!) : []
  return (
    <section aria-labelledby="parts" className="px-4 pt-4 pb-3">
      <div className="flex min-h-10 items-center justify-between gap-3">
        <h2 id="parts" className="text-lg leading-6">
          Parts
        </h2>
        {years.length > 0 ? (
          <label className="flex items-center gap-2 text-base text-muted-foreground">
            In
            <select
              value={choice.year}
              onChange={(e) => set({ year: e.target.value })}
              className="h-10 rounded-lg border border-input bg-raised px-2 text-base text-foreground"
            >
              {years.map((year) => (
                <option key={year}>{year}</option>
              ))}
            </select>
          </label>
        ) : (
          <span className="text-base text-muted-foreground">Total 100%</span>
        )}
      </div>
      {children}
      <ul className="mt-1">
        {mix.systems.map((s, i) => (
          <PartRow
            key={s.id}
            name={s.name}
            part={parts[i]}
            whole={choice.own !== null}
            onChange={(percent) => change(i, percent)}
          />
        ))}
      </ul>
      <p className="mt-2 text-base leading-5.5 text-muted-foreground">
        The parts always add up to 100%. Change one, and the others in the mix
        share the rest in proportion to their size. If nothing else is in the
        mix, the rest goes to cash.
      </p>
    </section>
  )
}

function PartRow({
  name,
  part,
  whole,
  onChange,
}: {
  name: string
  part: number
  whole: boolean
  onChange: (percent: number) => void
}) {
  const text = `${whole ? part : part.toFixed(1)}%`
  const used = part > 0.05
  return (
    <li className="flex min-h-11 items-center gap-2 border-t border-grid sm:min-h-10">
      <span
        className={cn(
          "min-w-0 grow truncate text-base sm:w-32 sm:grow-0",
          !used && "text-muted-foreground"
        )}
      >
        {name}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="size-10 sm:hidden"
        aria-label={`Less in ${name}`}
        disabled={part <= 0}
        onClick={() => onChange(Math.ceil(part / STEP - 1e-9) * STEP - STEP)}
      >
        <Minus />
      </Button>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(part)}
        aria-label={`Part in ${name}`}
        aria-valuetext={text}
        onChange={(e) => onChange(Number(e.target.value))}
        className={cn(
          "h-10 min-w-0 grow cursor-pointer max-sm:hidden",
          used ? "accent-pen" : "accent-noview"
        )}
      />
      <span
        className={cn(
          "w-13 text-right text-base",
          used ? "font-semibold" : "text-muted-foreground"
        )}
      >
        {text}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="size-10 sm:hidden"
        aria-label={`More in ${name}`}
        disabled={part >= 100}
        onClick={() => onChange(Math.floor(part / STEP + 1e-9) * STEP + STEP)}
      >
        <Plus />
      </Button>
    </li>
  )
}
