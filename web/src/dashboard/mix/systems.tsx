import { Fragment, memo } from "react"
import { PERIOD_NAMES } from "@/components/footer"
import { percent, signedPercent } from "@/lib/format"
import type { Period } from "@/lib/types"
import { cn } from "@/lib/utils"

import { hrefOf, sectionHref } from "../route"
import { PERIODS, type Mix } from "./data"
import { mixed, numbers } from "./engine"
import { gain } from "./result"
import { fell, stoppedLine } from "./words"

const cell =
  "w-15 pl-1.5 text-right leading-5 whitespace-nowrap max-sm:text-sm max-sm:whitespace-normal sm:w-24 split:w-28"

/** What each account trades, and what it did alone. */
export const Systems = memo(function Systems({ mix }: { mix: Mix }) {
  const results = (p: Period) =>
    mix.systems.map((_, i) => {
      const parts = mix.systems.map((_, j) => (i === j ? 1 : 0))
      return numbers(mix.periods[p], mixed(mix.periods[p], parts, "never"))
    })
  const alone = { development: results("development"), final: results("final") }
  return (
    <section aria-labelledby="systems" className="p-4">
      <h2 id="systems" className="text-lg leading-6">
        The {mix.systems.length} accounts, each alone
      </h2>
      <table aria-labelledby="systems" className="mt-3 w-full text-base">
        <thead className="text-sm text-muted-foreground">
          <tr className="border-b border-rule align-bottom leading-4.5">
            <th scope="col" className="pb-2 text-left font-medium split:w-44">
              System
            </th>
            <th
              scope="col"
              className="pb-2 text-left font-medium max-split:hidden"
            >
              What it does
            </th>
            {PERIODS.map((p) => (
              <Fragment key={p}>
                <th scope="col" className={cn(cell, "pb-2 font-medium")}>
                  {PERIOD_NAMES[p]}
                </th>
                <th scope="col" className={cn(cell, "pb-2 font-medium")}>
                  Largest fall, read weekly
                </th>
              </Fragment>
            ))}
          </tr>
        </thead>
        <tbody>
          {mix.systems.map((s, i) => {
            const about = `${s.idea ? `${s.idea} ` : ""}${s.about}.`
            return (
              <Fragment key={s.id}>
                <tr className="border-t border-border">
                  <th
                    scope="row"
                    className="pt-2 text-left leading-5 font-normal split:pb-2"
                  >
                    {s.name}
                  </th>
                  <td className="py-2 leading-5 text-muted-foreground max-split:hidden">
                    {about}
                  </td>
                  {PERIODS.map((p) => {
                    const n = alone[p][i]
                    return (
                      <Fragment key={p}>
                        <td
                          className={cn(cell, "pt-2 split:pb-2", gain(n.total))}
                        >
                          {signedPercent(n.total)}
                        </td>
                        <td className={cn(cell, "pt-2 split:pb-2")}>
                          {percent(n.fall)}
                        </td>
                      </Fragment>
                    )
                  })}
                </tr>
                <tr className="split:hidden">
                  <td
                    colSpan={5}
                    className="pb-2 text-sm leading-4.5 text-muted-foreground"
                  >
                    {about}
                  </td>
                </tr>
              </Fragment>
            )
          })}
        </tbody>
      </table>
      <p className="mt-2 text-base leading-6 text-muted-foreground">
        {stoppedLine(mix)}
      </p>
    </section>
  )
})

export function Notes({ mix }: { mix: Mix }) {
  const ours = mix.ways.find((w) => w.id === "ours")!
  const daily = PERIODS.map((p) => fell(ours.results[p].daily_fall))
  return (
    <section aria-labelledby="notes" className="p-4">
      <h2 id="notes" className="text-lg leading-6">
        How this was made
      </h2>
      <ul className="mt-2 list-disc space-y-2 gap-x-10 pl-4 text-base leading-6 marker:text-pencil split:columns-2 split:*:break-inside-avoid">
        <li>
          The systems were picked by a rule, before any mix was tested. We took
          our own system, both learned rules, always buying, always selling and
          cash. From each <a href={sectionHref("textbook")}>textbook family</a>{" "}
          we took the middle setting in its list. Their single results were
          already known, but the rule does not look at them.
        </li>
        <li>
          Each system has an account of its own, with our sizes, stop, costs and
          limits. An account that falls {percent(mix.loss_limit, 0)} from its
          highest balance stops for good. Its money then waits in cash. The
          final test starts with new accounts.
        </li>
        <li>
          Moving money between accounts is free here. In one joint account, a
          buy in one system and a sell in another would cancel out and save
          costs. This test leaves that out. A joint account would also reach its
          limits on other days.
        </li>
        <li>
          Equal parts, less for wilder ones, the best one, the best five and the
          best split use the {mix.systems.length - 1} systems and no cash.
          "Best" means the highest return in practice. For the best split it
          means the highest return for its swing.
        </li>
        <li>
          Returns are above cash and after costs. The yearly swing comes from
          weekly returns. Falls are measured at the end of each week and month.
          With every day in view, our system alone fell {daily[0]} in practice
          and {daily[1]} in the final test.
        </li>
        <li>
          The likely range comes from drawing blocks of days again many times.
          95% of the results are inside it.
        </li>
        <li>
          {mix.label} Both periods had been seen before this test, so nothing
          here proves an edge. See{" "}
          <a href={hrefOf("trades", "final")}>every trade</a> of our own system.
        </li>
      </ul>
    </section>
  )
}
