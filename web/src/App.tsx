import { MotionConfig } from "motion/react"
import { Logo } from "@/components/contents"
import { AI_LOG, REPORT, REPOSITORY, SUMMARY } from "@/components/footer"
import { FrontDoor } from "@/components/front-door"
import { Features } from "@/components/home/features"
import { Loader } from "@/components/loader"
import { SampleNote } from "@/components/sample-note"
import { Failed, Nothing } from "@/components/states"
import { buttonVariants } from "@/components/ui/button"
import { load } from "@/lib/data"
import { useData } from "@/lib/use-data"

/** The homepage: the result on the first screen, then what the dashboard can do. The work happens there. */
export default function App() {
  const index = useData("index", load.index)
  return (
    <MotionConfig reducedMotion="user">
      {index.status === "ready" && index.data.sample && <SampleNote />}
      <div className="flex min-h-svh flex-col">
        <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur-md">
          <div className="shell flex h-(--bar) items-center justify-between gap-4">
            <h1 className="flex items-center gap-2.5 text-lg">
              <Logo />
              TradeMaster
            </h1>
            <a
              href="dashboard/"
              data-slot="button"
              className={buttonVariants({
                variant: "outline",
                className: "min-h-10 py-1",
              })}
            >
              Dashboard
            </a>
          </div>
        </header>
        <main className="flex grow flex-col">
          {index.status === "loading" && (
            <Loader what="the results" className="min-h-[70svh]" />
          )}
          {index.status === "error" && (
            <div className="shell py-20">
              <Failed error={index.error} retry={index.retry} />
            </div>
          )}
          {index.status === "ready" &&
            (index.data.periods.length > 0 ? (
              <>
                <FrontDoor periods={index.data.periods} />
                <Features periods={index.data.periods} />
              </>
            ) : (
              <div className="shell py-20">
                <Nothing title="No results yet">
                  Run "showwork web" to write the data this page reads.
                </Nothing>
              </div>
            ))}
        </main>
        <footer className="border-t border-border">
          <div className="shell flex flex-wrap items-center justify-between gap-x-8 py-1 text-sm text-muted-foreground">
            <p className="py-2">Past data only. Not advice.</p>
            <nav
              aria-label="Project files"
              className="flex flex-wrap gap-x-5 [&_a]:inline-flex [&_a]:min-h-10 [&_a]:items-center"
            >
              <a href={REPOSITORY}>Code</a>
              <a href={AI_LOG}>AI log</a>
              <a href={REPORT}>Final report</a>
              <a href={SUMMARY}>One-page summary</a>
              <a href="dashboard/#sources">Data sources</a>
            </nav>
          </div>
        </footer>
      </div>
    </MotionConfig>
  )
}
