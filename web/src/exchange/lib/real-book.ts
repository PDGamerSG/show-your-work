import { toLots, toTicks, type Market } from "./market"

/** One message from the live feed. `first` and `last` number the changes in it. */
export interface Update {
  first: number
  last: number
  bids: [string, string][]
  asks: [string, string][]
}
export interface Snapshot {
  last: number
  bids: [string, string][]
  asks: [string, string][]
}

/** Best first. */
export type Levels = [ticks: number, lots: number][]

/**
 * The real order book, copied from the exchange. A snapshot gives every level, and each update after
 * it changes some. Updates are numbered without gaps, so a missing number means the copy is wrong.
 */
export class RealBook {
  readonly bids = new Map<number, number>()
  readonly asks = new Map<number, number>()
  private last: number | null = null
  private waiting: Update[] = []
  private readonly market: Market

  constructor(market: Market) {
    this.market = market
  }

  get ready() {
    return this.last !== null
  }

  /** False means a change was missed. The caller must fetch a new snapshot. */
  update(update: Update): boolean {
    if (this.last === null) {
      this.waiting.push(update)
      return true
    }
    if (update.last <= this.last) return true
    if (update.first > this.last + 1) {
      this.forget()
      this.waiting.push(update)
      return false
    }
    this.change(this.bids, update.bids)
    this.change(this.asks, update.asks)
    this.last = update.last
    return true
  }

  /** False means the snapshot is older than the updates we hold. Fetch another. */
  start(snapshot: Snapshot): boolean {
    const next = this.waiting.find((u) => u.last > snapshot.last)
    if (next && next.first > snapshot.last + 1) return false
    this.bids.clear()
    this.asks.clear()
    this.change(this.bids, snapshot.bids)
    this.change(this.asks, snapshot.asks)
    this.last = snapshot.last
    const waiting = this.waiting
    this.waiting = []
    return waiting.every((u) => this.update(u))
  }

  forget() {
    this.last = null
    this.waiting = []
  }

  levels(side: "bids" | "asks", count = Infinity): Levels {
    const sign = side === "bids" ? -1 : 1
    return [...this[side]].sort((a, b) => sign * (a[0] - b[0])).slice(0, count)
  }

  // The feed writes 48160 as "48160" and as "48160.0", so levels are kept by number, not by text.
  private change(side: Map<number, number>, levels: [string, string][]) {
    for (const [price, size] of levels) {
      const ticks = toTicks(this.market, price)
      const lots = toLots(this.market, size)
      if (!Number.isSafeInteger(ticks) || !Number.isSafeInteger(lots)) continue
      if (lots <= 0 || ticks <= 0) side.delete(ticks)
      else side.set(ticks, lots)
    }
  }
}
