export type TabOption<T extends string> = {
  value: T
  label: string
  activeClass?: string
}

const SIZES = {
  // Tall enough for a finger. A mouse needs less, so the panels stay compact there.
  sm: "min-h-10 text-xs lg:min-h-8",
  md: "min-h-10 text-sm",
}

/** One of a few. The open one is filled, and each shows that it can be pressed. */
export function Tabs<T extends string>({
  options,
  value,
  onChange,
  size = "sm",
  className = "",
  label,
}: {
  options: readonly TabOption<T>[]
  value: T
  onChange: (value: T) => void
  size?: keyof typeof SIZES
  className?: string
  label: string
}) {
  // A single choice is a title, not a button.
  if (options.length === 1)
    return (
      <p className={`px-1 text-sm font-semibold ${className}`}>
        {options[0].label}
      </p>
    )
  return (
    <div
      role="group"
      aria-label={label}
      className={`grid auto-cols-fr grid-flow-col gap-1 rounded-lg bg-foreground/5 p-1 ${className}`}
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`rounded-md px-1.5 text-center leading-tight font-semibold transition-[background-color,color,scale] active:scale-[0.97] ${SIZES[size]} ${
              active
                ? (option.activeClass ?? "bg-foreground text-background")
                : "text-muted-foreground hover:bg-foreground/10 hover:text-foreground"
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
