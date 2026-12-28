import type { Period } from "@/lib/types"
import type { Selection } from "@/lib/use-day-link"

/** What a part of the test may need. Each part is one file in this folder. */
export interface ChapterProps {
  period: Period
  other: Period | undefined
  choice: Selection | undefined
  choose: (choice: Selection) => void
  setPeriod: (period: Period) => void
}
