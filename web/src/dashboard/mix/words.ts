import { count as n, percent, signedPercent } from "@/lib/format"
import type { Period } from "@/lib/types"
import { PERIODS, type Mix, type Numbers } from "./data"

export const PERIOD_WORDS: Record<Period, string> = {
  development: "practice",
  final: "the final test",
}

export const made = (x: number) =>
  `${x < 0 ? "lost" : "made"} ${percent(Math.abs(x))}`
export const fell = (x: number) => percent(Math.abs(x))

const wayOf = (mix: Mix, id: string) => mix.ways.find((w) => w.id === id)!
const points = (x: number) => `${Math.abs(x * 100).toFixed(1)} points`
const systemsIn = (mix: Mix) => mix.systems.length - 1

export interface Finding {
  title: string
  text: string[]
}

/** 1: did equal parts fall less than their members, and less than our system with cash? */
export function fallFinding(mix: Mix): Finding {
  const equal = wayOf(mix, "equal")
  const ours = wayOf(mix, "ours")
  const lower = PERIODS.every(
    (p) => equal.results[p].fall > mix.effect[p].member_fall
  )
  const cashWins = PERIODS.filter(
    (p) => mix.effect[p].twin.fall > equal.results[p].fall
  )
  const title = lower
    ? "Mixing made the falls smaller than those of the average system"
    : "Mixing did not make the falls smaller in both periods"
  return {
    title,
    text: [
      ...PERIODS.map((p) => {
        const e = mix.effect[p]
        return `In ${PERIOD_WORDS[p]} the ${systemsIn(mix)} systems fell ${fell(e.member_fall)} on average. Equal parts of all of them fell ${fell(equal.results[p].fall)}, and ${e.deeper} of the ${systemsIn(mix)} fell further alone. Our system alone fell ${fell(ours.results[p].fall)}, counted at the end of weeks and months.`
      }),
      `Holding cash does this too. Take our system with enough cash to swing as much as equal parts do. It fell ${PERIODS.map((p) => `${fell(mix.effect[p].twin.fall)} in ${PERIOD_WORDS[p]}`).join(" and ")}. ${
        cashWins.length === 2
          ? "That is less than equal parts in both periods."
          : cashWins.length === 1
            ? `That is less than equal parts in ${PERIOD_WORDS[cashWins[0]]} only.`
            : "That is more than equal parts in both periods."
      } We know the right amount of cash only afterwards.`,
    ],
  }
}

/** 2: did equal parts earn more than the average member, and more than our system? */
export function returnFinding(mix: Mix): Finding {
  const equal = wayOf(mix, "equal")
  const apart = PERIODS.map((p) =>
    Math.abs(equal.results[p].total - mix.effect[p].member_total)
  )
  const range = (p: Period) => {
    const { yearly, low, high } = mix.effect[p].gap
    const side = low > 0 ? "above" : high < 0 ? "below" : null
    return `Against our system alone, equal parts made ${points(yearly)} a year ${yearly < 0 ? "less" : "more"} in ${PERIOD_WORDS[p]}. The likely range is ${signedPercent(low)} to ${signedPercent(high)} a year, ${side ? `all ${side} zero` : "so it could be zero"}.`
  }
  return {
    title:
      Math.max(...apart) < 0.01
        ? "Mixing did not raise the return"
        : "Mixing changed the return",
    text: [
      `A mix earns about the average of its members. ${PERIODS.map((p) => `In ${PERIOD_WORDS[p]} the average system ${made(mix.effect[p].member_total)} and equal parts ${made(equal.results[p].total)}.`).join(" ")}`,
      ...PERIODS.map(range),
    ],
  }
}

/** 3: did the split that was best in practice stay good? */
export function splitFinding(mix: Mix): Finding {
  const fitted = wayOf(mix, "fitted")
  const { count, development, final } = mix.random
  const again = fitted.yearly_results
  const stayed = final.beats_total >= 0.95 * count
  return {
    title: stayed
      ? "The best split in practice stayed good"
      : "The best split in practice did not stay good",
    text: [
      `It ${made(fitted.results.development.total)} in practice and beat ${n(development.beats_total)} of ${n(count)} random splits. In the final test it ${made(fitted.results.final.total)} and beat ${n(final.beats_total)} of them.`,
      `It was chosen by its return for its swing, and by that measure it beat ${n(development.beats)} in practice and ${n(final.beats)} in the final test. That measure is hard to read when most splits lose, because a larger swing then looks better.`,
      ...(again
        ? [
            `Fitted again each January on earlier years only, it ${made(again.development.total)} in practice and ${made(again.final.total)} in the final test.`,
          ]
        : []),
    ],
  }
}

/** Leaves out a period that is still closed. */
export function summaryLine(
  name: string,
  results: Partial<Record<Period, Numbers>>
) {
  const open = PERIODS.filter((p) => results[p])
  const closed = results.final
    ? ""
    : " The final test is closed until you lock your split."
  return `${name}. It ${open.map((p) => `${made(results[p]!.total)} in ${PERIOD_WORDS[p]}, with a largest fall of ${fell(results[p]!.fall)}`).join(". It ")}.${closed}`
}

/** "strong", for a link between two systems. */
export function linkWord(x: number): string {
  const size = Math.abs(x)
  if (size < 0.2) return "almost no link"
  const strength = size < 0.5 ? "weak" : size < 0.8 ? "clear" : "strong"
  return `${strength}, ${x > 0 ? "same way" : "opposite ways"}`
}

/** "Our system 60% and Cash 40%" */
export function partsInWords(mix: Mix, percents: number[], most = 4): string {
  const named = percents.flatMap((x, i) =>
    x > 0 ? [`${mix.systems[i].name} ${x}%`] : []
  )
  if (named.length > most) return `a split of ${named.length} systems`
  return named.length > 1
    ? `${named.slice(0, -1).join(", ")} and ${named.at(-1)}`
    : named[0]
}

/** Which accounts reached the overall loss limit. */
export function stoppedLine(mix: Mix): string {
  const said = PERIODS.map((p, k) => {
    const names = mix.systems.filter((s) => s.closed[k]).map((s) => s.name)
    const list =
      names.length > 1
        ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
        : (names[0] ?? "none")
    return `${list} in ${PERIOD_WORDS[p]}`
  })
  return `Reached the overall loss limit of ${percent(mix.loss_limit, 0)} and stopped: ${said.join(", ")}.`
}
