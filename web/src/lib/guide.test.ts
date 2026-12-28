import { readFileSync } from "node:fs"
import { expect, it } from "vitest"
import { TOOLS } from "@/dashboard/views"
import { CHAPTERS } from "./chapters"
import { ABOUT, ASKED, BRIEFS, TESTS } from "./guide"

const read = (name: string) =>
  JSON.parse(readFileSync(`public/data/${name}.json`, "utf8"))
const percent = (x: number, digits = 1) =>
  `${Math.abs(100 * x).toFixed(digits)}%`

const [practice, final] = ["development", "final"].map((p) =>
  read(`${p}/summary`)
)
const answer = (section: string, word: RegExp) =>
  TESTS.find((t) => t.section === section && word.test(t.question))!
const has = (text: string, ...parts: (string | number)[]) =>
  parts.forEach((part) => expect(text).toContain(String(part)))

it("describes every tool and every section, and no other", () => {
  const ids = [
    ...TOOLS.map((v) => v.id),
    ...CHAPTERS.flatMap((c) => c.sections.map(([id]) => id)),
  ]
  expect(Object.keys(ABOUT).sort()).toEqual([...ids].sort())
  expect(Object.keys(BRIEFS)).toEqual(CHAPTERS.map((c) => c.id))
  for (const { section } of TESTS) expect(ids).toContain(section)
  for (const { see } of ASKED) expect(ids).toContain(see)
})

it("gives the saved numbers of the two tests", () => {
  has(
    BRIEFS.result.did,
    `lost ${percent(practice.total_return)}`,
    `made ${percent(final.total_return)}`
  )
  has(
    BRIEFS.risks.answer,
    percent(final.largest_drawdown),
    percent(final.worst_trade_loss, 2)
  )
  has(BRIEFS.risks.did, percent(final.planned_trade_loss))
  has(ABOUT.trades, practice.trades + final.trades)
  has(BRIEFS.decisions.answer, practice.trades + final.trades)
  const unseen = answer("results", /tuned/).result
  has(unseen, percent(final.total_return))
  has(final.claims[0].detail, "Likely range -0.4% to +2.8%")
  has(unseen, "-0.4% to +2.8%")
  const target = answer("results", /target/)
  has(target.result, `${final.months_hit} of ${final.months} months`)
  has(target.test, percent(final.target_monthly, 2))
  const twice = final.cost_check.find(
    (c: { multiple: number }) => c.multiple === 2
  )
  has(answer("results", /costs/).result, percent(twice.total_return))
})

it("says who won against the three simple choices", () => {
  const others = (p: string) => {
    const [ours, ...rest] = read(`${p}/same_money`).rows
    expect(ours.name).toBe("system")
    expect(rest).toHaveLength(3)
    return rest.map(
      (r: { total_return: number }) => ours.total_return > r.total_return
    )
  }
  expect(others("final")).toEqual([true, true, true])
  expect(others("development")).toEqual([false, false, false])
})

it("names the one factor that beat luck in the final test", () => {
  const factors: { name: string; verdict: string; fakes: number }[] =
    read("final/factors")
  expect(
    factors.filter((f) => f.verdict === "Better than luck").map((f) => f.name)
  ).toEqual(["Value"])
  has(BRIEFS.five.did, factors[0].fakes)
})

it("gives the saved numbers of the later checks", () => {
  const { outcome, rules, ours } = read("lab/textbook")
  const best = rules[outcome.best]
  const textbook = answer("textbook", /./)
  has(
    textbook.result,
    percent(best.development.total_return),
    percent(best.final.total_return)
  )
  const madeMore = (p: "development" | "final") =>
    rules.filter(
      (r: Record<string, { total_return: number }>) =>
        r[p].total_return > ours[p].total_return
    ).length
  expect(madeMore("final")).toBe(0)
  has(textbook.test, `${outcome.tries} textbook rules`)
  has(textbook.result, `In practice ${madeMore("development")} did`)
  has(BRIEFS.lab.better, `In practice, ${madeMore("development")} of them did`)
  has(ABOUT.textbook, outcome.tries)
  has(BRIEFS.lab.did, outcome.tries)

  const ways = read("lab/selling").periods.final.ways.length - 1
  has(BRIEFS.lab.did, `${ways} ways`)
  has(ABOUT.selling, ways)

  const tuning = read("tuning").outcome
  has(answer("tuning", /./).test, tuning.mixes)
  has(
    answer("tuning", /./).result,
    percent(tuning.best_practice),
    percent(tuning.its_final)
  )

  const { cuts, cheats } = read("peeking")
  has(BRIEFS.checks.did, cuts.length)
  has(answer("peek", /./).test, cuts.length)
  expect(
    cuts.every((c: { decisions_changed: number }) => c.decisions_changed === 0)
  ).toBe(true)
  expect(cheats.map((c: { caught: number }) => c.caught)).toEqual([
    cuts.length,
    cuts.length,
  ])

  const ready = read("lab/ready")
  has(ABOUT.ready, `${ready.rows.length} checks`, `meet ${ready.met}`)
  has(BRIEFS.book.better, `${read("final/worse_fills").gone_at} hundredths`)
})
