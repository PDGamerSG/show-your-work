import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { CURRENCY_NAMES } from "@/lib/day"
import type { Pack } from "./pack"
import { Options, Panel, SliderRow, SwitchRow } from "./parts"
import {
  CHOICES,
  keyOf,
  lastLeave,
  OUR_SIGNALS,
  READS,
  SIGNALS,
  TEXTBOOK_SIGNALS,
  type ChoiceKey,
  type RANGES,
  type Settings,
  type SignalId,
} from "./settings"
import { limitsSentence, SIGNAL_WORDS } from "./words"

export type Change = (changes: Partial<Settings>) => void

interface Props {
  s: Settings
  pack: Pack
  change: Change
}

type SliderKey = keyof typeof RANGES

function Setting({
  id,
  s,
  pack,
  change,
  of,
  max,
}: Props & { id: SliderKey; of?: string; max?: number }) {
  return (
    <SliderRow
      id={id}
      value={s[id]}
      ours={pack.ours[id]}
      max={max}
      label={of}
      onChange={(value) => change({ [id]: value })}
    />
  )
}

export function Starts({ s, pack, change }: Props) {
  const key = keyOf(s, pack.ours)
  return (
    <Panel id="starts" title="Start from">
      <div className="mt-3 grid grid-cols-2 gap-1.5">
        {pack.starts.map((start) => {
          const settings = { ...pack.ours, ...start.settings }
          const here = keyOf(settings, pack.ours) === key
          return (
            <Button
              key={start.name}
              variant="outline"
              size="sm"
              aria-pressed={here}
              title={start.about}
              className="min-h-10 px-2 aria-pressed:border-foreground"
              onClick={() => change(settings)}
            >
              {start.name}
            </Button>
          )
        })}
      </div>
      <p className="mt-3 min-h-11 text-base leading-5.5 text-muted-foreground">
        {pack.starts.find(
          (start) =>
            keyOf({ ...pack.ours, ...start.settings }, pack.ours) === key
        )?.about ?? "Your own system. A start replaces all of its settings."}
      </p>
    </Panel>
  )
}

const isChoice = (key: keyof Settings): key is ChoiceKey => key in CHOICES

function Signal({ id, ...props }: Props & { id: SignalId }) {
  const { s, change } = props
  const { name, about } = SIGNAL_WORDS[id]
  const on = s.on.includes(id)
  // The storm shares the interest gap with carry, so one slider is enough when both are on.
  const reads = READS[id].filter(
    (key) => !(id === "storm" && key === "carry" && s.on.includes("carry"))
  )
  return (
    <li className="border-t border-border">
      <SwitchRow
        name={name}
        about={about}
        on={on}
        onChange={(next) =>
          change({
            on: SIGNALS.filter((x) => (x === id ? next : s.on.includes(x))),
          })
        }
      />
      {on && (
        <div className="pb-2 sm:pl-12">
          {reads.map((key) =>
            isChoice(key) ? (
              key === "trend" ? (
                <select
                  key={key}
                  aria-label={`${name}: times to look back`}
                  value={s.trend}
                  onChange={(event) => change({ trend: event.target.value })}
                  className="mb-1 h-10 w-full rounded-lg border border-input bg-raised px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {CHOICES.trend.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.name}
                    </option>
                  ))}
                </select>
              ) : (
                <Options
                  key={key}
                  label={`${name}: how far back`}
                  className={key === "strong" ? "grid-cols-4" : "grid-cols-2"}
                  value={String(s[key])}
                  options={
                    key === "strong"
                      ? CHOICES.strong.map((o) => ({
                          ...o,
                          name: `${o.value} mo.`,
                        }))
                      : CHOICES[key]
                  }
                  onPick={(value) =>
                    change({ [key]: key === "strong" ? Number(value) : value })
                  }
                />
              )
            ) : (
              <Setting
                key={key}
                id={key as SliderKey}
                of={sliderName(name, key as SliderKey)}
                {...props}
              />
            )
          )}
        </div>
      )}
    </li>
  )
}

const sliderName = (signal: string, key: SliderKey) =>
  key.endsWith("Top") || key === "interest"
    ? `${signal}: currencies each way`
    : `${signal}: ${key === "carry" ? "smallest interest gap" : key === "valueYears" ? "years of past" : "setting"}`

export function Signals(props: Props) {
  const lists = [
    ["Our five factors", OUR_SIGNALS],
    ["From textbooks", TEXTBOOK_SIGNALS],
  ] as const
  return (
    <Panel
      id="signals"
      title="Signals"
      aside={`${props.s.on.length} of ${SIGNALS.length} on`}
    >
      <p className="mt-1 text-base leading-5.5 text-muted-foreground">
        Each one votes to buy, to sell, or not at all. The tick on a slider is
        our setting.
      </p>
      {lists.map(([title, ids]) => (
        <div key={title} className="mt-4">
          <h3 className="pb-2 text-base leading-5">{title}</h3>
          <ul>
            {ids.map((id) => (
              <Signal key={id} id={id} {...props} />
            ))}
          </ul>
        </div>
      ))}
    </Panel>
  )
}

export function Decision({ asked, ...props }: Props & { asked: Settings }) {
  const { leave, enter } = props.s
  return (
    <Panel id="decision" title="Open and close">
      <div className="mt-2">
        <Setting id="enter" {...props} />
        <Setting id="leave" {...props} max={lastLeave(props.s.enter)} />
      </div>
      <p className="mt-1 text-base leading-5.5 text-muted-foreground">
        {asked.leave > leave
          ? `You chose to close at ${asked.leave}. That needs more than ${asked.leave} votes to open, so ${leave} is used while it opens at ${enter}.`
          : "Buy votes minus sell votes. Below 0 waits until the votes turn against the position."}
      </p>
      <h3 className="mt-5 text-base leading-5">Limits you cannot change</h3>
      <p className="mt-1 text-base leading-5.5 text-muted-foreground">
        {limitsSentence(props.pack.rules)}
      </p>
    </Panel>
  )
}

export function Risk(props: Props) {
  return (
    <Panel id="size" title="Size and limits" aside="Share of the balance">
      <div className="mt-2">
        {(["loss", "stop", "jump", "cap", "gross", "net"] as const).map(
          (id) => (
            <Setting key={id} id={id} {...props} />
          )
        )}
      </div>
      <p className="mt-1 text-base leading-5.5 text-muted-foreground">
        A trade plans to lose no more than the planned loss at its stop. The
        stop is measured in usual daily moves.
      </p>
    </Panel>
  )
}

export function CostsAndCurrencies({ s, pack, change }: Props) {
  const inside = pack.currencies.filter((code) => !s.out.includes(code))
  return (
    <Panel id="costs" title="Costs and currencies">
      <Options
        label="Costs"
        className="mt-3 grid-cols-3"
        value={String(s.cost)}
        options={[
          { value: "1", name: "Our costs" },
          { value: "2", name: "2 times" },
          { value: "3", name: "3 times" },
        ]}
        onPick={(value) => change({ cost: Number(value) })}
      />
      <ToggleGroup
        multiple
        variant="outline"
        aria-label="Currencies to trade"
        value={inside}
        onValueChange={(next) =>
          change({ out: pack.currencies.filter((c) => !next.includes(c)) })
        }
        className="mt-3 grid w-full grid-cols-5 gap-1.5 sm:grid-cols-9 split:grid-cols-3"
      >
        {pack.currencies.map((code) => (
          <ToggleGroupItem
            key={code}
            value={code}
            aria-label={CURRENCY_NAMES[code] ?? code}
            // Somebody has to be left to trade.
            disabled={inside.length === 1 && inside[0] === code}
            className="min-h-10 min-w-0 px-1 motion-reduce:transition-none"
          >
            {code}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <p className="mt-2 text-base leading-5.5 text-muted-foreground">
        Press a currency to leave it out. At least one stays.
      </p>
    </Panel>
  )
}
