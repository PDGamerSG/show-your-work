import { VerdictMark } from "@/components/marks"
import { Await } from "@/components/states"
import { load } from "@/lib/data"
import { count } from "@/lib/format"
import { verdictKind } from "@/lib/lineup"
import type { Factor, Num, Period } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"

const usable = (x: Num | undefined): x is number =>
  typeof x === "number" && Number.isFinite(x)

/** Each factor against its fakes, drawn as depth, the way an order book shows size. */
export function FakesBeaten({ period }: { period: Period }) {
  const data = useData(`factors/${period}`, () => load.factors(period))
  return (
    <section
      aria-labelledby="beaten-title"
      className="panel mt-4 overflow-hidden lg:mt-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 px-4 pt-5 pb-3 sm:px-6">
        <h2 id="beaten-title" className="text-lg">
          Did each factor beat its fakes?
        </h2>
        <p className="text-base text-muted-foreground">
          A fake is the same factor, acting on the wrong days. Luck alone lands
          near the middle.
        </p>
      </div>
      <Await from={data} what="the factors" height={[714, 621, 339]}>
        {(factors) => (
          <ul className="pb-2">
            {factors.map((f) => (
              <FactorRow key={f.factor} factor={f} />
            ))}
          </ul>
        )}
      </Await>
    </section>
  )
}

function FactorRow({ factor }: { factor: Factor }) {
  const { fakes_beaten: beaten, fakes } = factor
  const share = usable(beaten) && fakes > 0 ? beaten / fakes : null
  const kind = verdictKind(factor.verdict)
  return (
    <li className="relative isolate grid grid-cols-[1fr_auto] items-center gap-x-6 border-t border-border px-4 py-3 sm:px-6 xl:grid-cols-[7rem_1fr_8rem_12rem]">
      {share !== null && (
        <>
          <span
            aria-hidden="true"
            className={cn(
              "absolute inset-y-0 left-0 -z-10",
              kind === "better" ? "bg-for/14" : "bg-raised"
            )}
            style={{ width: `${share * 100}%` }}
          />
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-1/2 -z-10 w-px bg-rule"
          />
        </>
      )}
      <strong className="font-semibold">{factor.name}</strong>
      <span className="text-base leading-snug max-xl:order-1 max-xl:col-span-2 max-xl:mt-1">
        {factor.question}
        <span className="mt-0.5 block text-sm text-muted-foreground">
          {factor.reason}
        </span>
      </span>
      <span className="text-right">
        {usable(beaten) ? `${count(beaten)} of ${count(fakes)}` : "not tested"}
      </span>
      <span
        className={cn(
          "flex items-center gap-2 text-base max-xl:order-2 max-xl:col-span-2 max-xl:mt-1 xl:pl-4",
          kind === "better" ? "text-for" : "text-muted-foreground"
        )}
      >
        <VerdictMark kind={kind} className="size-4" />
        {factor.verdict}
      </span>
    </li>
  )
}
