import * as factors from "./factors"
import type { FixedRules, Market } from "./pack"
import type { Settings, SignalId } from "./settings"
import * as textbook from "./textbook"

const LOSERS = { week: 5, month: factors.MONTH }
/** Old signals are kept while there are fewer than this, so going back to one is instant. */
const KEPT = 60

/** Works out votes, and remembers them: most changes touch one signal only. */
export class VoteDesk {
  private readonly market: Market
  private readonly rules: FixedRules
  private readonly currencies: string[]
  private readonly kept = new Map<string, unknown>()

  constructor(market: Market, rules: FixedRules, currencies: string[]) {
    this.market = market
    this.rules = rules
    this.currencies = currencies
  }

  private once<T>(key: string, work: () => T): T {
    if (!this.kept.has(key)) {
      const [oldest] = this.kept.keys()
      if (this.kept.size >= KEPT) this.kept.delete(oldest)
      this.kept.set(key, work())
    }
    return this.kept.get(key) as T
  }

  private looks(every: textbook.Every) {
    return this.once(`looks ${every}`, () => textbook.looks(this.market, every))
  }

  /** The votes of one signal: 1 is buy, -1 is sell. */
  signal(id: SignalId, s: Settings): Int8Array {
    const { market, rules } = this
    const inside = this.currencies.map((code) => !s.out.includes(code))
    const rank = (
      key: string,
      score: () => Float64Array,
      top: number,
      every: textbook.Every
    ) =>
      this.once(`${key} ${top} ${s.out}`, () =>
        textbook.ranked(score(), top, this.looks(every), inside)
      )
    const carry = () =>
      this.once(`carry ${s.carry}`, () => factors.carry(market, s.carry))

    switch (id) {
      case "trend":
        return this.once(`trend ${s.trend}`, () =>
          factors.trend(market, s.trend)
        )
      case "carry":
        return carry()
      case "value":
        return this.once(`value ${s.value} ${s.valueYears}`, () =>
          factors.value(market, s.value, s.valueYears)
        )
      case "storm": {
        const ratio = this.once("storm", () =>
          factors.stormRatio(market, rules)
        )
        return this.once(`storm ${s.storm} ${s.carry}`, () =>
          factors.storm(ratio, s.storm, carry())
        )
      }
      case "crowd":
        return this.once(`crowd ${s.crowd}`, () =>
          factors.crowd(market, s.crowd, rules.crowd_weeks)
        )
      case "average":
        return this.once(`average ${s.average}`, () =>
          textbook.average(market, s.average)
        )
      case "breakout":
        return this.once(`breakout ${s.breakout}`, () =>
          textbook.breakout(market, s.breakout)
        )
      case "losers": {
        const every = s.losers === "month" ? "month" : "week"
        const score = () =>
          textbook.strength(market, LOSERS[every]).map((x) => -x)
        return rank(`losers ${every}`, score, s.losersTop, every)
      }
      case "strong": {
        const score = () => textbook.strength(market, s.strong * factors.MONTH)
        return rank(`strong ${s.strong}`, score, s.strongTop, "month")
      }
      case "interest":
        return rank(
          "interest",
          () => textbook.interestGap(market),
          s.interest,
          "month"
        )
    }
  }

  /** The sum of every signal that is on. A currency that is left out gets no votes. */
  net(s: Settings): Int8Array {
    const { width, price } = this.market
    const net = new Int8Array(price.length)
    for (const id of s.on) {
      const votes = this.signal(id, s)
      for (let i = 0; i < net.length; i++) net[i] += votes[i]
    }
    this.currencies.forEach((code, j) => {
      if (s.out.includes(code))
        for (let i = j; i < net.length; i += width) net[i] = 0
    })
    return net
  }
}
