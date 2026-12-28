import {
  FakeMarket,
  newAccount,
  readAccount,
  START_MONEY,
  type Account,
  type Outcome,
  type Ticket,
} from "./fake"
import { canTrade, type Market } from "./market"
import { currentMode, TRADING, type Mode } from "./modes"
import { pricesOf } from "./prices"
import { RealBook } from "./real-book"

const KEYS: Record<Mode, string> = {
  dummy: "practice-exchange-dummy",
  live: "practice-exchange",
}

function load(mode: Mode): Account {
  try {
    return readAccount(localStorage.getItem(KEYS[mode])) ?? newAccount()
  } catch {
    return newAccount() // storage is switched off
  }
}

/** One fake account for each half of the page. They live in this browser and nowhere else. */
const accounts: Record<Mode, Account> = {
  dummy: load("dummy"),
  live: load("live"),
}
/** The market on screen. Starting again must clear its fake book too. */
const openSessions = new Set<Session>()
const watchers = new Set<() => void>()
let version = 0

function changed() {
  version++
  watchers.forEach((tell) => tell())
}

function save(mode = currentMode()) {
  try {
    localStorage.setItem(KEYS[mode], JSON.stringify(accounts[mode]))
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
export const currentAccount = () => accounts[currentMode()]

export function addMoney() {
  const account = currentAccount()
  account.cash += START_MONEY
  account.deposited += START_MONEY
  save()
  changed()
}

export function startAgain() {
  accounts[currentMode()] = newAccount()
  save()
  openSessions.forEach((s) => s.useAccount())
  changed()
}

export type Status = "loading" | "live" | "paused" | "failed"

/** One open market: the book from its prices, and the fake one around it. */
export class Session {
  readonly symbol: string
  readonly mode: Mode
  market: Market | null = null
  real: RealBook | null = null
  fake: FakeMarket | null = null
  status: Status = "loading"
  private closed = false
  private asking = false
  private stops: (() => void)[] = []

  constructor(symbol: string, mode = currentMode()) {
    this.symbol = symbol
    this.mode = mode
  }

  private get account() {
    return accounts[this.mode]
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
    save(this.mode)
    changed()
    return outcome
  }

  cancel(id: string) {
    const { account } = this
    const order = account.orders.find((o) => o.id === id)
    if (!order) return
    if (order.symbol === this.symbol) this.fake?.cancel(id)
    else if (this.market) {
      // An order in a market that is not open waits in the account, not in a book.
      const elsewhere = { ...this.market, symbol: order.symbol }
      new FakeMarket(elsewhere, account).cancel(id)
    }
    save(this.mode)
    changed()
  }

  useAccount() {
    if (!this.market || !TRADING[this.mode] || !canTrade(this.symbol)) return
    this.fake = new FakeMarket(this.market, this.account)
    if (this.real?.ready) this.fake.mirror(this.real)
  }

  private set(status: Status) {
    this.status = status
    changed()
  }

  private async begin() {
    const { feed, getMarket } = pricesOf(this.mode)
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
        if (real.start(await pricesOf(this.mode).getDepth(this.symbol)))
          return this.draw()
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
    const fills = this.account.fills.length
    this.fake?.mirror(this.real)
    if (this.account.fills.length !== fills) save(this.mode)
    this.set("live")
  }
}
