import { expect, it } from "vitest"
import text from "../../../public/data/lab/pack.json?raw"
import type { Pack } from "./pack"
import { complete, keyOf, readSettings, toParams } from "./settings"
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
