import { useState } from "react"
import { Calls } from "@/components/calls"
import { OneDay } from "@/components/day"
import { Lineup } from "@/components/lineup"
import { OneTrade } from "@/components/story"
import { YourOwnTrade } from "@/components/your-trade"
import type { ChapterProps } from "./props"
import { Staged } from "./staged"

export default function Decisions({ period, choice, choose }: ChapterProps) {
  const [followed, setFollowed] = useState<string | null>(null)
  return (
    <Staged>
      <Lineup period={period} />
      <OneDay
        period={period}
        choice={choice}
        choose={choose}
        onFollow={setFollowed}
      />
      <OneTrade period={period} followed={followed} onFollow={setFollowed} />
      <YourOwnTrade period={period} />
      <Calls period={period} />
    </Staged>
  )
}
