import type { Market } from "./pack"
import type { Prepared } from "./prepare"
import { room, stopHit, wantedSize, type Gate, type Sizing } from "./risk"

export type Reason = "votes" | "stop" | "drawdown" | "retired" | "end of test"

export interface Trade {
  /** Which currency, and the rows of the market when it opened and closed. */
  j: number
  side: 1 | -1
  opened: number
  closed: number
  net: number
  reason: Reason
  /** Rows when the position was cut to half. */
  halvings: number[]
}

interface Position {
  opened: number
  entry: number
  units: number // below zero when sold
  distance: number
  costs: number
  pnl: number
  halvings: number[]
  reduced: boolean // already at half size, so never cut again
}

export interface BookRules {
  enter: number
  leave: number
  costMultiple: number
  cooloff: number
  sizing: Sizing
  stressGap: number[]
  exposure: { gross: number; net: number; minRoom: number }
}

/** The open positions, and the orders for the next day. A copy of _Book in src/showwork/engine.py. */
export class Book {
  // A Map keeps the order of opening, as the Python engine does.
  readonly held = new Map<number, Position>()
  readonly trades: Trade[] = []
  halve = false
  reduced = false
  private readonly exits = new Map<number, Reason>()
  private readonly openings = new Map<number, number>()
  private readonly coolUntil: Int32Array
  private readonly market: Market
  private readonly data: Prepared
  private readonly rules: BookRules

  constructor(market: Market, data: Prepared, rules: BookRules) {
    this.market = market
    this.data = data
    this.rules = rules
    this.coolUntil = new Int32Array(market.width)
  }

  /** Fill yesterday's orders at today's price, then count what the night brought. */
  settle(t: number, before: number, last: boolean) {
    const { price, width } = this.market
    const { longCarry, shortCarry } = this.data
    // Today's fills earn nothing for the move on the way here.
    const overnight = Array.from(this.held, ([j, p]) => ({
      j,
      p,
      units: p.units,
    }))
    const { costs, closed } = this.fill(t, before, last)
    let gain = 0
    let interest = 0
    for (const { j, p, units } of overnight) {
      const i = (t - 1) * width + j
      const move = units * (price[i + width] - price[i])
      const carry = Math.abs(units) * (units > 0 ? longCarry : shortCarry)[i]
      p.pnl += move + carry
      gain += move
      interest += carry
    }
    for (const { j, p, reason } of closed)
      this.trades.push({
        j,
        side: p.units > 0 ? 1 : -1,
        opened: p.opened,
        closed: t,
        net: p.pnl - p.costs,
        reason,
        halvings: p.halvings,
      })
    return { gain, interest, costs }
  }

  private fill(t: number, before: number, last: boolean) {
    const { price, width } = this.market
    const row = t * width
    const closed: { j: number; p: Position; reason: Reason }[] = []
    let costs = 0
    const charge = (units: number, j: number) =>
      Math.abs(units) * this.data.fee[row + j] * this.rules.costMultiple
    const close = (j: number, reason: Reason) => {
      const p = this.held.get(j)!
      this.held.delete(j)
      const fee = charge(p.units, j)
      p.costs += fee
      costs += fee
      closed.push({ j, p, reason })
      if (reason === "stop") this.coolUntil[j] = t + this.rules.cooloff
    }

    for (const [j, reason] of this.exits) close(j, reason)
    if (this.halve)
      for (const [j, p] of this.held) {
        if (p.reduced) continue
        p.units *= 0.5
        p.reduced = true
        p.halvings.push(t)
        const fee = charge(p.units, j)
        p.costs += fee
        costs += fee
      }
    for (const [j, weight] of this.openings) {
      // The size uses the balance and the price when the order was written.
      const i = row - width + j
      const units = (weight * before) / price[i]
      const fee = charge(units, j)
      costs += fee
      this.held.set(j, {
        opened: t,
        entry: price[row + j],
        units,
        distance: this.data.vol[i] * this.rules.sizing.stopSigmas,
        costs: fee,
        pnl: 0,
        halvings: [],
        reduced: this.reduced,
      })
    }
    if (last) for (const j of [...this.held.keys()]) close(j, "end of test")
    return { costs, closed }
  }

  /** Write the closing orders. Returns the exposure of what stays open. */
  private planExits(t: number, net: Int8Array, equity: number, gate: Gate) {
    this.exits.clear()
    this.openings.clear()
    const row = t * this.market.width
    let gross = 0
    let dollar = 0
    for (const [j, p] of this.held) {
      const side = p.units > 0 ? 1 : -1
      const price = this.market.price[row + j]
      if (gate === "RETIRED") this.exits.set(j, "retired")
      else if (gate === "DRAWDOWN_PAUSE") this.exits.set(j, "drawdown")
      else if (stopHit(side, p.entry, price, p.distance))
        this.exits.set(j, "stop")
      else if (side * net[row + j] <= this.rules.leave)
        this.exits.set(j, "votes")
      else {
        let weight = (p.units * price) / equity
        if (this.halve && !p.reduced) weight *= 0.5
        gross += Math.abs(weight)
        dollar += weight
      }
    }
    return { gross, dollar }
  }

  /** Decide today, for tomorrow's price. */
  decide(
    t: number,
    net: Int8Array,
    equity: number,
    factor: number,
    gate: Gate
  ) {
    let { gross, dollar } = this.planExits(t, net, equity, gate)
    if (gate !== "OK") return
    const { width } = this.market
    const { enter, sizing, stressGap, exposure } = this.rules
    const row = t * width
    const votes = (j: number) => net[row + j]
    const wants: number[] = []
    for (let j = 0; j < width; j++) {
      const free = !this.held.has(j) || this.exits.get(j) === "votes"
      if (Math.abs(votes(j)) >= enter && free) wants.push(j)
    }
    // More votes go first. Equal votes keep the order of the currencies.
    wants.sort((a, b) => Math.abs(votes(b)) - Math.abs(votes(a)))
    for (const j of wants) {
      if (t < this.coolUntil[j]) continue
      const side = votes(j) > 0 ? 1 : -1
      const wanted = wantedSize(this.data.vol[row + j], stressGap[j], sizing)
      const [weight] = room(wanted * factor, side, gross, dollar, exposure)
      if (!weight) continue
      this.openings.set(j, side * weight)
      gross += weight
      dollar += side * weight
    }
  }
}
