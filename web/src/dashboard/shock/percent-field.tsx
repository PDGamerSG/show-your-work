import { useState } from "react"
import { Input } from "@/components/ui/input"
import { signedPercent } from "@/lib/format"
import { typedPercent } from "./settings"

/** A move in percent. While someone types, their own text stays in the box. */
export function PercentField({
  label,
  value,
  change,
}: {
  label: string
  value: number
  change: (percent: number) => void
}) {
  const [typed, setTyped] = useState<string | null>(null)
  const wrong = typed !== null && typedPercent(typed) === null
  return (
    <Input
      aria-label={label}
      aria-invalid={(wrong && typed !== "") || undefined}
      value={typed ?? signedPercent(value, 2)}
      autoComplete="off"
      className="h-10 rounded-md px-2 text-right tabular-nums"
      onFocus={(event) => event.target.select()}
      onChange={(event) => {
        setTyped(event.target.value)
        const percent = typedPercent(event.target.value)
        if (percent !== null) change(percent)
      }}
      onKeyDown={(event) => event.key === "Enter" && setTyped(null)}
      onBlur={() => setTyped(null)}
    />
  )
}
