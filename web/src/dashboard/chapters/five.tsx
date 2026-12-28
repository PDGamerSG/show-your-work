import { Factors } from "@/components/factors"
import { FakesBeaten } from "@/components/fakes-beaten"
import { Team } from "@/components/team"
import type { ChapterProps } from "./props"
import { Staged } from "./staged"

export default function Five({ period }: ChapterProps) {
  return (
    <Staged>
      <FakesBeaten period={period} />
      <Factors period={period} />
      <Team />
    </Staged>
  )
}
