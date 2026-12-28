/// <reference types="node" />
import assert from "node:assert/strict"
import { readFileSync, readdirSync } from "node:fs"
import { expect, it } from "vitest"
import type { DayDecision, Year } from "./types"
import { changeVote, LEVELS, newTrade, voteReason } from "./votes"

it("matches each displayed level to its own section of rules.toml", () => {
  const rules = readFileSync("../rules.toml", "utf8")
  for (const [section, fields] of Object.entries(LEVELS)) {
    const body = rules.split("[" + section + "]")[1].split("\n[")[0]
    for (const [key, value] of Object.entries(fields)) {
      const line = body.split("\n").find((line) => line.startsWith(key + " "))
      const raw = line!.split("#")[0].split("=")[1]
      expect(JSON.parse(raw), section + "." + key).toEqual(value)
    }
  }
})

it("keeps the entry and Storm rules even when Carry changes", () => {
  expect([-3, -2, -1, 0, 1, 2, 3].map(newTrade)).toEqual([
    "SELL",
    "SELL",
    "STAY OUT",
    "STAY OUT",
    "STAY OUT",
    "BUY",
    "BUY",
  ])
  const votes = [0, 1, 0, -1, 0]
  expect(changeVote(votes, 3, 1)).toEqual(votes)
  const silent = changeVote(votes, 1, 0)
  expect(silent[3]).toBe(0)
  expect(changeVote(silent, 3, 1)).toEqual(silent)
  expect(changeVote(changeVote(votes, 1, -1), 3, 1)).toEqual([0, -1, 0, 1, 0])
  expect(votes).toEqual([0, 1, 0, -1, 0])
})

// Check each reason against the exported text independently of the page's rule code.
// A printed boundary can represent either side of the unrounded value.
function check(row: DayDecision) {
  const [trend, carry, value, storm, crowd] = row.votes
  const [direction, interest, gap, moves, report] = row.readings
  const [t, c, v, s, r] = row.readings.map((_, i) => voteReason(row, i))
  assert.match(t, /At least 2 periods must agree/)
  if (!trend) assert.equal(direction, "No direction won a majority")
  else
    assert.match(
      direction,
      trend > 0 ? /^Up over [23] of 3/ : /^Down over [23] of 3/
    )

  const rate = interest.includes("same")
    ? 0
    : Number(interest.split("%")[0].split(" ")[1])
  assert.ok(Number.isFinite(rate))
  assert.equal(carry, rate > 0.5 ? (interest.includes("more") ? 1 : -1) : 0)
  assert.match(c, /exceed 0.50%/)
  assert.equal(c.includes("This gap did not"), !carry)

  const distance = gap.startsWith("At") ? 0 : parseFloat(gap)
  const below = gap.includes("below")
  const line = below ? 4.88 : 5.13
  assert.ok(Number.isFinite(distance))
  assert.match(v, /4\.88% below average.*5\.13% above/)
  if (distance === line) {
    assert.ok(value === 0 || value === (below ? 1 : -1))
    assert.match(v, /unrounded/)
  } else {
    assert.equal(value, distance > line ? (below ? 1 : -1) : 0)
    assert.equal(v.includes("Neither line"), !value)
  }

  const ratio = Number(moves.split(" ")[2])
  assert.ok(Number.isFinite(ratio))
  if (ratio !== 1.5) assert.equal(storm, ratio > 1.5 && carry ? -carry : 0)
  assert.match(s, /Above 1\.5 times normal.*only cancel Carry/)
  assert.equal(s.includes("no vote to cancel"), !carry)
  assert.equal(s.includes("did not cross"), Boolean(carry && !storm))
  assert.equal(s.includes("two votes cancelled"), Boolean(storm))

  if (row.currency === "SEK" || row.currency === "NOK") {
    assert.equal(report, "No current reading")
    assert.equal(crowd, 0)
    assert.match(r, /No trader report exists/)
    return
  }
  assert.match(r, /Below 10%.*rise over 4 weeks.*Above 90%.*fall/)
  if (report === "No current reading") {
    assert.equal(crowd, 0)
    assert.match(r, /Without a current reading/)
    return
  }
  const rank = parseFloat(report.split("ranked at ")[1])
  assert.ok(Number.isFinite(rank))
  const change = report.endsWith("risen")
    ? 1
    : report.endsWith("fallen")
      ? -1
      : 0
  assert.equal(crowd, change)
  if (crowd === 1) assert.ok(rank <= 10)
  if (crowd === -1) assert.ok(rank >= 90)
  assert.equal(r.includes("did not rise"), !crowd && rank < 10)
  assert.equal(r.includes("did not fall"), !crowd && rank > 90)
  assert.equal(r.includes("inside those lines"), rank > 10 && rank < 90)
}

it.each(["development", "final"])(
  "checks every saved %s vote and reason",
  (period) => {
    const folder = "public/data/" + period
    const dates = new Set<string>()
    for (const file of readdirSync(folder + "/days")) {
      const year: Year = JSON.parse(
        readFileSync(folder + "/days/" + file, "utf8")
      )
      for (const [day, record] of Object.entries(year)) {
        dates.add(day)
        assert.equal(record.currencies.length, 9)
        for (const row of record.currencies) {
          try {
            check(row)
          } catch (error) {
            throw new Error(day + " " + row.currency, { cause: error })
          }
        }
      }
    }
    expect([...dates].sort()).toEqual(
      JSON.parse(readFileSync(folder + "/days.json", "utf8")).dates
    )
  }
)
