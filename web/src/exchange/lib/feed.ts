import type { Update } from "./real-book"

/** Live public prices. This connection only listens: it has no key and sends no orders. */
const ADDRESS = "wss://ws.backpack.exchange"
/** The ticker speaks every second, so this much silence means the line is dead. */
const SILENCE_MS = 15_000
const LONGEST_WAIT_MS = 30_000
const IDLE_MS = 3_000

export interface LiveTicker {
  symbol: string
  firstPrice: string
  lastPrice: string
  high: string
  low: string
  volume: string
  quoteVolume: string
}
export interface LiveTrade {
  id: number
  isBuyerMaker: boolean
  price: string
  quantity: string
  timestamp: number
}
interface Messages {
  depth: Update
  ticker: LiveTicker
  trade: LiveTrade
}
type Listener = (data: never) => void

const text = (v: unknown) => (typeof v === "string" ? v : "")
const pairs = (v: unknown) =>
  (Array.isArray(v) ? v : []).filter(
    (p): p is [string, string] =>
      Array.isArray(p) && typeof p[0] === "string" && typeof p[1] === "string"
  )

/** The feed's one-letter names, turned into words. */
function read(d: Record<string, unknown>): Messages[keyof Messages] | null {
  switch (d.e) {
    case "depth":
      return {
        first: Number(d.U),
        last: Number(d.u),
        bids: pairs(d.b),
        asks: pairs(d.a),
      }
    case "ticker":
      return {
        symbol: text(d.s),
        firstPrice: text(d.o),
        lastPrice: text(d.c),
        high: text(d.h),
        low: text(d.l),
        volume: text(d.v),
        quoteVolume: text(d.V),
      }
    case "trade":
      return {
        id: Number(d.t),
        isBuyerMaker: d.m === true,
        price: text(d.p),
        quantity: text(d.q),
        // Millionths of a second.
        timestamp: Math.floor(Number(d.T) / 1000),
      }
  }
  return null
}

export class Feed {
  private socket: WebSocket | null = null
  private readonly listeners = new Map<string, Set<Listener>>()
  private readonly watchers = new Set<(connected: boolean) => void>()
  private heard = 0
  private failures = 0
  private retry: ReturnType<typeof setTimeout> | undefined
  private watch: ReturnType<typeof setInterval> | undefined
  private idle: ReturnType<typeof setTimeout> | undefined

  /** Listen to one stream, for example ("depth", "depth.200ms.SOL_USDC"). */
  on<K extends keyof Messages>(
    _kind: K,
    stream: string,
    listener: (data: Messages[K]) => void
  ): () => void {
    clearTimeout(this.idle)
    const all = this.listeners.get(stream) ?? new Set()
    if (all.size === 0) {
      this.listeners.set(stream, all)
      this.send("SUBSCRIBE", [stream])
    }
    all.add(listener as Listener)
    this.connect()
    return () => {
      all.delete(listener as Listener)
      if (all.size > 0 || this.listeners.get(stream) !== all) return
      this.listeners.delete(stream)
      this.send("UNSUBSCRIBE", [stream])
      if (this.listeners.size === 0)
        this.idle = setTimeout(() => this.stop(), IDLE_MS)
    }
  }

  /** Told each time the line opens or drops. After it opens, earlier messages may be missing. */
  onLine(watcher: (connected: boolean) => void): () => void {
    this.watchers.add(watcher)
    return () => this.watchers.delete(watcher)
  }

  private connect() {
    if (this.socket || this.listeners.size === 0) return
    clearTimeout(this.retry)
    const socket = new WebSocket(ADDRESS)
    this.socket = socket
    this.heard = Date.now()
    socket.onopen = () => {
      this.failures = 0
      this.send("SUBSCRIBE", [...this.listeners.keys()])
      this.watchers.forEach((tell) => tell(true))
    }
    socket.onmessage = (event) => {
      this.heard = Date.now()
      try {
        const { stream, data } = JSON.parse(String(event.data))
        const message = data && read(data)
        if (message)
          this.listeners.get(stream)?.forEach((l) => l(message as never))
      } catch (error) {
        // One bad message must not stop the rest.
        console.warn("Skipped a price message", error)
      }
    }
    socket.onclose = () => {
      if (this.socket === socket) this.lost()
    }
    clearInterval(this.watch)
    this.watch = setInterval(() => {
      if (Date.now() - this.heard > SILENCE_MS) this.lost()
    }, 2_000)
  }

  private lost() {
    this.drop()
    this.watchers.forEach((tell) => tell(false))
    const wait = Math.min(LONGEST_WAIT_MS, 1_000 * 2 ** this.failures++)
    this.retry = setTimeout(() => this.connect(), wait)
  }

  private drop() {
    clearInterval(this.watch)
    const socket = this.socket
    this.socket = null
    if (socket) {
      socket.onclose = socket.onmessage = socket.onopen = null
      socket.close()
    }
  }

  private stop() {
    clearTimeout(this.retry)
    this.drop()
  }

  private send(method: string, params: string[]) {
    if (this.socket?.readyState === WebSocket.OPEN && params.length)
      this.socket.send(JSON.stringify({ method, params }))
  }
}

export const feed = new Feed()
