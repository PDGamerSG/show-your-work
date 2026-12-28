import {
  FakeMarket,
  newAccount,
  readAccount,
  START_MONEY,
  type Account,
  type Outcome,
  type Ticket,
} from "./fake"
import { feed } from "./feed"
import { canTrade, type Market } from "./market"
import { RealBook } from "./real-book"
import { getDepth, getMarket } from "./rest"

const KEY = "practice-exchange"

function load(): Account {
  try {
    return readAccount(localStorage.getItem(KEY)) ?? newAccount()
  } catch {
    return newAccount() // storage is switched off
  }
}

/** One fake account for the whole page. It lives in this browser and nowhere else. */
let account = load()
/** The market on screen. Starting again must clear its fake book too. */
const openSessions = new Set<Session>()
const watchers = new Set<() => void>()
let version = 0

function changed() {
  version++
  watchers.forEach((tell) => tell())
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(account))
  } catch {
    // The account still works until the page is closed.
  }
}

export const subscribe = (tell: () => void) => {
  watchers.add(tell)
  return () => {
    watchers.delete(tell)
  }
}
export const currentVersion = () => version
export const currentAccount = () => account

export function addMoney() {
  account.cash += START_MONEY
  account.deposited += START_MONEY
  save()
  changed()
}

export function startAgain() {
  account = newAccount()
  save()
  openSessions.forEach((s) => s.useAccount())
  changed()
}

export type Status = "loading" | "live" | "paused" | "failed"

/** One open market: the real book, and the fake one around it. */
export class Session {
  readonly symbol: string
  market: Market | null = null
  real: RealBook | null = null
  fake: FakeMarket | null = null
  status: Status = "loading"
  private closed = false
  private asking = false
  private stops: (() => void)[] = []

  constructor(symbol: string) {
    this.symbol = symbol
  }

  open() {
    openSessions.add(this)
    this.closed = false
    void this.begin()
    return () => {
      this.closed = true
      this.stops.forEach((stop) => stop())
      this.stops = []
      openSessions.delete(this)
    }
  }

  retry() {
    this.set("loading")
    void this.begin()
  }

  place(ticket: Ticket): Outcome {
    if (this.status !== "live" || !this.fake)
      return { ok: false, reason: "Trading is paused until prices are back." }
    const outcome = this.fake.place(ticket)
    save()
    changed()
    return outcome
  }

  cancel(id: string) {
    const order = account.orders.find((o) => o.id === id)
    if (!order) return
    if (order.symbol === this.symbol) this.fake?.cancel(id)
    else if (this.market) {
      // An order in a market that is not open waits in the account, not in a book.
      const elsewhere = { ...this.market, symbol: order.symbol }
      new FakeMarket(elsewhere, account).cancel(id)
    }
    save()
    changed()
  }

  useAccount() {
    if (!this.market || !canTrade(this.symbol)) return
    this.fake = new FakeMarket(this.market, account)
    if (this.real?.ready) this.fake.mirror(this.real)
  }

  private set(status: Status) {
    this.status = status
    changed()
  }

  private async begin() {
    try {
      const market = this.market ?? (await getMarket(this.symbol))
      if (this.closed || this.real) return this.closed ? undefined : this.sync()
      this.market = market
      const real = (this.real = new RealBook(market))
      this.useAccount()
      this.stops.push(
        feed.onLine((connected) => {
          real.forget()
          this.set(connected ? "loading" : "paused")
          if (connected) void this.sync()
        }),
        feed.on("depth", `depth.200ms.${this.symbol}`, (update) => {
          if (!real.update(update)) void this.sync()
          else if (real.ready) this.draw()
        })
      )
      await this.sync()
    } catch (error) {
      console.warn(error)
      if (!this.closed) this.set("failed")
    }
  }

  /** Fetch a snapshot until one fits the updates we already hold. */
  private async sync() {
    const { real } = this
    if (!real || this.asking) return
    this.asking = true
    try {
      for (let attempt = 0; attempt < 12 && !this.closed; attempt++) {
        if (real.start(await getDepth(this.symbol))) return this.draw()
        await new Promise((done) => setTimeout(done, 1_500))
      }
      throw new Error("The book could not be matched with its updates")
    } catch (error) {
      console.warn(error)
      if (!this.closed) this.set("failed")
    } finally {
      this.asking = false
    }
  }

  private draw() {
    if (this.closed || !this.real) return
    const fills = account.fills.length
    this.fake?.mirror(this.real)
    if (account.fills.length !== fills) save()
    this.set("live")
  }
}
