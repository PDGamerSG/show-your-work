import { Dollar } from "@/components/dollar"
import { Drills } from "@/components/drills"
import { FireDrill } from "@/components/fire-drill"
import { Risk } from "@/components/limits"
import { Waiting } from "@/components/waiting"
import { Foldable } from "@/lib/foldable"
import type { ChapterProps } from "./props"
import { Staged } from "./staged"

export default function Risks({ period }: ChapterProps) {
  return (
    <Staged>
      <Dollar period={period} />
      <Risk period={period} />
      <FireDrill period={period} />
      <Foldable>
        <Drills />
        <Waiting period={period} />
      </Foldable>
    </Staged>
  )
}
