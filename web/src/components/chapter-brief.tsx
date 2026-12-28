import type { ReactNode } from "react"
import type { Chapter } from "@/lib/chapters"
import { BRIEFS } from "@/lib/guide"

/** On top of each part of the test: what we did, what is better about it, and what it answers. */
export function ChapterBrief({ of }: { of: Chapter }) {
  const brief = BRIEFS[of.id]
  if (!brief) return null
  return (
    <dl
      data-slot="chapter-brief"
      className="mb-5 grid gap-x-10 gap-y-5 border-y border-border py-5 lg:grid-cols-3 lg:py-6"
    >
      <Fact name="What we did">{brief.did}</Fact>
      <Fact name="Better than a plain backtest">{brief.better}</Fact>
      <Fact name="What the problem asks">
        <q>{brief.asked}</q>{" "}
        <span className="text-foreground">{brief.answer}</span>
      </Fact>
    </dl>
  )
}

const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="max-w-[42rem]">
    <dt className="font-medium">{name}</dt>
    <dd className="mt-1 text-muted-foreground">{children}</dd>
  </div>
)
