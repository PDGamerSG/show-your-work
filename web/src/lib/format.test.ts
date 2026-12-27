import { describe, expect, it } from "vitest"
import {
  cents,
  count,
  date,
  longDate,
  money,
  month,
  percent,
  plural,
  signedPercent,
  years,
} from "./format"

describe("format", () => {
  it("writes percents with a real minus sign", () => {
    expect(percent(0.034)).toBe("3.4%")
    expect(percent(-0.11)).toBe("−11.0%")
    expect(signedPercent(0.034)).toBe("+3.4%")
    expect(signedPercent(-0.0271, 2)).toBe("−2.71%")
  })

  it("never writes a signed zero", () => {
    expect(signedPercent(-0.00001)).toBe("0.0%")
    expect(signedPercent(0)).toBe("0.0%")
    expect(percent(-0.0001)).toBe("0.0%")
    expect(money(-0.2)).toBe("$0")
  })

  it("says so when a number is missing", () => {
    expect(percent(null)).toBe("not available")
    expect(signedPercent(undefined)).toBe("not available")
    expect(money(Number.NaN)).toBe("not available")
    expect(count(null)).toBe("not available")
    expect(date(null)).toBe("not available")
  })

  it("writes money and counts", () => {
    expect(money(1_034_000)).toBe("$1,034,000")
    expect(money(-4100)).toBe("−$4,100")
    expect(cents(-22.85)).toBe("−$22.85")
    expect(cents(1.2)).toBe("$1.20")
    expect(plural(1, "trade")).toBe("1 trade")
    expect(plural(1200, "trade")).toBe("1,200 trades")
  })

  it("reads dates without moving them across time zones", () => {
    expect(date("2008-10-08")).toBe("8 Oct 2008")
    expect(longDate("2015-01-15")).toBe("Thursday 15 Jan 2015")
    expect(month("2005-01")).toBe("Jan 2005")
    expect(years("2005-01-03", "2016-12-30")).toBe("12 years")
    expect(years("2020-01-01", "2020-04-01")).toBe("3 months")
  })
})
