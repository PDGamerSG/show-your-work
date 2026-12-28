import { LeavingOut } from "@/components/leaving-out"
import { Markets } from "@/components/markets"
import { Money } from "@/components/money"
import { Results } from "@/components/results"
import { Tuning } from "@/components/tuning"
import type { ChapterProps } from "./props"
import { Staged } from "./staged"

export default function Result({ period, other, setPeriod }: ChapterProps) {
  return (
    <Staged>
      <Results period={period} other={other} onPeriod={setPeriod} />
      <Markets period={period} />
      <Tuning />
      <LeavingOut period={period} />
      <Money period={period} />
    </Staged>
  )
}
