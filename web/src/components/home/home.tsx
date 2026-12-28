import { ArrowRightIcon } from "lucide-react"
import { Markets } from "@/components/home/markets"
import { Overview } from "@/components/overview"
import { CHAPTERS, HOME } from "@/lib/chapters"
import type { Period } from "@/lib/types"

/** Under the headline: the balance, the nine currencies, and the way into each chapter. */
export function Home({ period }: { period: Period }) {
  return (
    <>
      <div className="mt-10 grid gap-4 lg:mt-14 lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-5">
        <Overview period={period} />
        <Markets period={period} />
      </div>
      <nav aria-labelledby="explore-title" className="mt-20 lg:mt-28">
        <h2
          id="explore-title"
          className="text-[2rem] leading-[1.1] tracking-[-0.03em] sm:text-5xl"
        >
          Doubt it? Check for yourself.
        </h2>
        <ul className="mt-8 border-b border-border lg:mt-12">
          {CHAPTERS.filter((c) => c !== HOME).map((c) => (
            <li key={c.id} className="border-t border-border">
              <a
                href={`#${c.id}`}
                className="group flex items-center justify-between gap-6 py-5 no-underline! sm:py-6"
              >
                <span className="text-xl leading-tight font-medium tracking-tight sm:text-[1.75rem]">
                  {c.question}
                </span>
                <span className="flex shrink-0 items-center gap-4 text-base text-muted-foreground">
                  <span className="max-sm:sr-only">{c.name}</span>
                  <ArrowRightIcon
                    aria-hidden="true"
                    className="size-5 transition-[translate,color] duration-200 group-hover:translate-x-1 group-hover:text-for motion-reduce:transition-none"
                  />
                </span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </>
  )
}
