import { expect, it } from "vitest"
import text from "../../../public/data/lab/pack.json?raw"
import book from "../../../public/data/lab/textbook.json?raw"
import type { Textbook } from "@/lib/lab-textbook"
import { Desk } from "./desk"
import type { Pack } from "./pack"
import {
  complete,
  isPublished,
  keyOf,
  readAsked,
  readSettings,
  toParams,
} from "./settings"
import { describe as nameOf } from "./words"

const pack = JSON.parse(text) as Pack
const { ours, currencies } = pack
const read = (query: string) =>
  readSettings(new URLSearchParams(query), ours, currencies)

it("reads an empty address as our own system", () => {
  expect(read("")).toEqual(ours)
  expect(keyOf(ours, ours)).toBe("")
})

it("turns nonsense into settings that a slider can show", () => {
  const s = read(
    "on=trend.magic&enter=99&leave=9&loss=abc&cap=-4&stop=5.3&trend=7&strong=5&cost=Infinity&gross="
  )
  expect(s).toEqual({
    ...ours,
    on: ["trend"],
    enter: 5,
    leave: 4,
    cap: 5,
    stop: 5.5,
  })
  expect(read(`out=${currencies.join(".")}`).out).toEqual([])
  expect(read("on=").on).toEqual([])
})

it("never closes at the votes that open", () => {
  expect(complete(ours, { enter: 1, leave: 3 }).leave).toBe(0)
})

it("gives one name to systems that differ only in a signal that is off", () => {
  const key = (changes: object) => keyOf(complete(ours, changes), ours)
  expect(key({ average: 50 })).toBe("")
  expect(key({ on: ["average"], average: 50 })).not.toBe(
    key({ on: ["average"] })
  )
  // The storm uses the interest gap, even when carry does not vote.
  expect(key({ on: ["storm"], carry: 1 })).not.toBe(key({ on: ["storm"] }))
  expect(key({ on: ["trend"], carry: 1 })).toBe(key({ on: ["trend"] }))
})

it("keeps an address short", () => {
  const params = toParams({ ...ours, on: ["trend", "strong"], loss: 1 }, ours)
  const kept = Object.entries(params).filter(([, value]) => value !== null)
  expect(kept).toEqual([
    ["on", "trend.strong"],
    ["loss", "1"],
  ])
})

it("names a system by its start, or by what differs", () => {
  expect(nameOf(ours, pack)).toBe("Our system")
  expect(nameOf(complete(ours, { loss: 1, out: ["CHF"] }), pack)).toBe(
    "Our five · planned loss 1.0% · without CHF"
  )
})

it("keeps the closing votes a visitor chose while the opening votes move", () => {
  const at = (enter: number) =>
    readAsked(new URLSearchParams(`enter=${enter}&leave=3`), ours, currencies)
  expect([4, 2, 4].map((enter) => at(enter).leave)).toEqual([3, 3, 3])
  expect([4, 2, 4].map((n) => complete(ours, at(n)).leave)).toEqual([3, 1, 3])
})

it("calls a system published only if the main page has its final result", () => {
  const desk = new Desk(pack)
  const { rules } = JSON.parse(book) as Textbook
  const claimed = [
    ...[10, 20, 50, 100, 150, 200, 250].map((average) => ({
      on: ["average"],
      average,
    })),
    ...[20, 50, 100, 250].map((breakout) => ({ on: ["breakout"], breakout })),
    ...["week", "month"].flatMap((losers) =>
      [1, 2, 3, 4].map((losersTop) => ({ on: ["losers"], losers, losersTop }))
    ),
    ...[1, 3, 6, 12].flatMap((strong) =>
      [1, 2, 3, 4].map((strongTop) => ({ on: ["strong"], strong, strongTop }))
    ),
    ...[1, 2, 3, 4].map((interest) => ({ on: ["interest"], interest })),
  ]
    .map((changes) => complete(ours, { ...changes, enter: 1 } as object))
    .filter((s) => isPublished(s, ours))
  expect(claimed.length).toBe(6 + 3 + 6 + 12 + 3)
  for (const s of claimed) {
    const { trades, totalReturn } = desk.test(s, "final").facts
    const found = rules.some(
      ({ final }) =>
        final.trades === trades &&
        Math.abs(final.total_return - totalReturn) < 1e-5
    )
    expect(found, keyOf(s, ours)).toBe(true)
  }
  expect(isPublished(ours, ours)).toBe(true)
  for (const changes of [
    { on: ["interest"] }, // two votes, so it never trades
    { on: ["interest"], enter: 1, loss: 1 },
    { on: ["trend"], enter: 1 },
    { on: [] },
  ])
    expect(isPublished(complete(ours, changes as object), ours)).toBe(false)
})
