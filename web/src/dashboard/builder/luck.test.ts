import { expect, it } from "vitest"
import text from "../../../public/data/lab/pack.json?raw"
import { Desk } from "./desk"
import { expectedHighest, luckOf, spreadOf } from "./luck"
import type { Pack } from "./pack"

/** Chance that repeats: the same numbers on every run. */
function dice(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}
/** The mark for a number of tries that has one. */
const markOf = (tries: number, days: number) => luckOf(tries, days).mark ?? NaN
const average = (list: number[]) =>
  list.reduce((sum, x) => sum + x, 0) / list.length

it("knows the expected highest of a few normal draws", () => {
  // The first two are 1 / sqrt(pi) and 3 / (2 sqrt(pi)). The others are in statistics tables.
  const known = [
    [1, 0],
    [2, 0.5642],
    [3, 0.8463],
    [10, 1.5388],
    [100, 2.5076],
  ]
  for (const [tries, highest] of known)
    expect(expectedHighest(tries)).toBeCloseTo(highest, 3)
})

it("has no mark for a single try", () => {
  expect(luckOf(1, 3073).mark).toBeNull()
  expect(luckOf(0, 3073).mark).toBeNull()
  expect(luckOf(2, 3073).mark).toBeCloseTo(0.16, 2)
})

it("agrees with draws from a simulated normal curve", () => {
  const roll = dice(1)
  const draw = () =>
    Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(2 * Math.PI * roll())
  const best = Array.from({ length: 4000 }, () =>
    Math.max(...Array.from({ length: 20 }, draw))
  )
  const { past } = luckOf(20, 252)
  const mark = markOf(20, 252)
  expect(Math.abs(average(best) - mark)).toBeLessThan(0.04)
  const beaten = best.filter((x) => x > mark).length / best.length
  expect(Math.abs(beaten - past)).toBeLessThan(0.03)
})

it("agrees with systems that have no skill, traded by our engine without costs", () => {
  const pack = JSON.parse(text) as Pack
  const net = new Desk(pack).net(pack.ours)
  // No financing and no interest, so a system without skill has nothing to win or lose.
  pack.rules.financing_markup_pct = 0
  pack.market.rates = pack.market.rates.map(() => pack.market.usd_rate)
  const free = new Desk(pack)
  const roll = dice(2)
  const width = pack.currencies.length
  const [first, stop] = pack.periods.development
  const days = stop - first
  // Our votes, moved to other days and turned over by a coin, know nothing about the prices.
  const scores = Array.from({ length: 400 }, () => {
    const by = 252 + Math.floor(roll() * (days - 504))
    const side = roll() < 0.5 ? -1 : 1
    const moved = new Int8Array(net.length)
    for (let i = 0; i < days * width; i++)
      moved[first * width + i] =
        side * net[first * width + ((i + by * width) % (days * width))]
    const s = { ...pack.ours, cost: 0 }
    return free.trade(moved, s, "development").facts.score
  })
  const middle = average(scores)
  const spread = Math.sqrt(average(scores.map((x) => (x - middle) ** 2)))
  expect(Math.abs(middle)).toBeLessThan(0.05)
  expect(Math.abs(spread / spreadOf(days) - 1)).toBeLessThan(0.15)
  const best = Array.from({ length: 2000 }, () =>
    Math.max(
      ...Array.from({ length: 20 }, () => scores[Math.floor(roll() * 400)])
    )
  )
  expect(Math.abs(average(best) - markOf(20, days))).toBeLessThan(0.08)
  // 400 runs of twelve years. A busy machine needs more than the usual five seconds.
}, 60_000)
