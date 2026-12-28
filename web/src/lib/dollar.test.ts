import { describe, expect, it } from "vitest"
import { coinNote, growthNote, headline, inWords } from "./dollar"
import type { Dollar } from "./types"

const facts = (change: Partial<Dollar>): Dollar => ({
  share: 0.815,
  low: 0.78,
  high: 0.844,
  random_share: 0.624,
  random_low: 0.535,
  random_high: 0.722,
  random_tries: 999,
  random_as_high: 0,
  by_count: [],
  days_held: 0.88,
  all_jump_loss: 0.112,
  all_jump_date: "2012-08-28",
  ...change,
})

describe("the headline", () => {
  it("uses the nearest plain fraction", () => {
    expect(inWords(0.5)).toBe("About half")
    expect(inWords(0.68)).toBe("About two-thirds")
    expect(inWords(0.815)).toBe("About four-fifths")
    expect(inWords(0.99)).toBe("Nearly all")
  })

  it("changes when the dollar is not the main bet, or nothing was held", () => {
    expect(headline(0.815)).toBe(
      "About four-fifths of the daily ups and downs were one bet: the dollar."
    )
    expect(headline(0.2)).toMatch(/were not a bet on the dollar/)
    expect(headline(null)).toBe("One bet or many?")
  })
})

describe("the coin", () => {
  it("says whether our share is above, inside or below the coin's", () => {
    expect(coinNote(facts({}))).toMatch(/None of 999 coin tries/)
    expect(coinNote(facts({ random_as_high: 3 }))).toMatch(/Only 3 of 999/)
    expect(coinNote(facts({ share: 0.6 }))).toMatch(/about the same, 62%/)
    expect(coinNote(facts({ share: 0.3 }))).toMatch(/less than that/)
    expect(coinNote(facts({ share: null }))).toBe("")
  })
})

describe("more positions", () => {
  const group = (positions: number, days: number, share: number) => ({
    positions,
    days,
    share,
  })

  it("answers yes or no from the data and leaves out rare days", () => {
    expect(
      growthNote([group(1, 446, 0.55), group(6, 137, 0.93), group(7, 14, 0.1)])
    ).toBe(
      "No. When one is open, the dollar is usually 55% of the risk. When six are open, it is 93%."
    )
    expect(growthNote([group(1, 90, 0.9), group(4, 90, 0.4)])).toMatch(/^Yes/)
    // The final test: up to 95% with five, then lower with seven.
    expect(
      growthNote([group(1, 515, 0.68), group(5, 162, 0.95), group(7, 20, 0.59)])
    ).toBe(
      "Mostly not. When one is open, the dollar is usually 68% of the risk. When five are open, it is 95%. It falls after that, to 59% with seven open, on only 20 days."
    )
    expect(growthNote([group(1, 90, 0.9)])).toMatch(/too few days/)
    expect(growthNote([])).toMatch(/too few days/)
  })
})
