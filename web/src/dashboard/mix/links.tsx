import { memo } from "react"
import type { Period } from "@/lib/types"
import { Options } from "./controls"
import type { Mix } from "./data"
import { linkWord } from "./words"

const show = (x: number | null) =>
  x === null ? "none" : `${x < 0 ? "−" : ""}${Math.abs(x).toFixed(2)}`

/** Blue for the same way, grey for opposite ways. The sign says it too. */
const shade = (x: number | null) => ({
  backgroundColor: x
    ? `color-mix(in srgb, var(${x > 0 ? "--series" : "--noview"}) ${Math.round(Math.abs(x) * 55)}%, transparent)`
    : undefined,
})

export const Links = memo(function Links({
  mix,
  params,
  set,
}: {
  mix: Mix
  params: URLSearchParams
  set: (changes: Record<string, string | null>) => void
}) {
  const period: Period =
    params.get("links") === "development" ? "development" : "final"
  // Cash never moves, so it has no links.
  const systems = mix.systems.slice(0, -1)
  const asked = systems.findIndex((s) => s.id === params.get("system"))
  const at = Math.max(0, asked)
  return (
    <section aria-labelledby="links" className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
        <div className="max-w-[42rem]">
          <h2 id="links" className="text-lg leading-6">
            Which systems move together?
          </h2>
          <p className="mt-1 text-base leading-6 text-muted-foreground">
            A link of 1 means that two systems always gain and lose together. 0
            means no link. −1 means that one gains when the other loses. Mixing
            helps most where links are low. The average link was{" "}
            {show(mix.effect.development.link)} in practice and{" "}
            {show(mix.effect.final.link)} in the final test.
          </p>
        </div>
        <Options
          label="Years of the links"
          className="grid-cols-2 split:w-60 max-split:hidden"
          value={period}
          options={[
            { id: "development", name: "Practice" },
            { id: "final", name: "Final test" },
          ]}
          onPick={(id) =>
            set({ links: id === "development" ? "development" : null })
          }
        />
      </div>
      <table
        aria-label={`Links of weekly returns, ${period === "final" ? "final test" : "practice"}`}
        className="mt-4 w-full table-fixed border-separate border-spacing-px text-sm max-split:hidden"
      >
        <thead>
          <tr className="align-bottom text-muted-foreground">
            <td className="w-34" />
            {systems.map((s) => (
              <th
                key={s.id}
                scope="col"
                className="pb-1.5 text-center leading-4 font-medium"
              >
                {s.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {systems.map((s, row) => (
            <tr key={s.id}>
              <th
                scope="row"
                className="pr-2 text-left text-base leading-4.5 font-normal"
              >
                {s.name}
              </th>
              {systems.map((other, col) => {
                const x = mix.links[period][row][col]
                return row === col ? (
                  <td key={other.id} className="h-8 text-center text-pencil">
                    <span className="sr-only">itself</span>
                  </td>
                ) : (
                  <td
                    key={other.id}
                    style={shade(x)}
                    className="h-8 text-center"
                  >
                    {show(x)}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-4 split:hidden">
        <label className="block text-base">
          Links of
          <select
            value={systems[at].id}
            onChange={(e) => set({ system: e.target.value })}
            className="mt-1 block h-11 w-full max-w-sm rounded-lg border border-input bg-raised px-3 text-base text-foreground"
          >
            {systems.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <table
          aria-label={`Links of ${systems[at].name}`}
          className="mt-3 w-full max-w-2xl text-base"
        >
          <thead className="text-sm text-muted-foreground">
            <tr className="border-b border-rule">
              <th scope="col" className="py-2 text-left font-medium">
                With
              </th>
              <th scope="col" className="w-18 py-2 text-right font-medium">
                Practice
              </th>
              <th scope="col" className="w-20 py-2 text-right font-medium">
                Final test
              </th>
            </tr>
          </thead>
          <tbody>
            {systems
              .map((s, i) => ({ s, i }))
              .filter(({ i }) => i !== at)
              .map(({ s, i }) => {
                const final = mix.links.final[at][i]
                return (
                  <tr key={s.id} className="border-t border-border">
                    <th
                      scope="row"
                      className="py-1.5 text-left leading-5 font-normal"
                    >
                      {s.name}
                      {final !== null && (
                        <span className="block text-sm leading-4 text-muted-foreground">
                          {linkWord(final)}
                        </span>
                      )}
                    </th>
                    {[mix.links.development[at][i], final].map((x, k) => (
                      <td key={k} className="py-1.5 pl-1 text-right">
                        <span
                          style={shade(x)}
                          className="inline-block rounded-sm px-1.5"
                        >
                          {show(x)}
                        </span>
                      </td>
                    ))}
                  </tr>
                )
              })}
          </tbody>
        </table>
      </div>
    </section>
  )
})
