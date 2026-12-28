import { useSyncExternalStore } from "react"

export const SPEEDS = [5, 20, 60] as const
export type Speed = (typeof SPEEDS)[number]

/** Browsers stop a page that rewrites its address too often, so a moving day waits. */
const SETTLED_MS = 250
const PLAYING_MS = 1000

interface Now {
  row: number
  playing: boolean
}

/**
 * The chosen day. It lives outside React, so 60 days a second redraw the panels
 * and not the whole page.
 */
export class Clock {
  private speed: Speed = 20
  private now: Now
  private listeners = new Set<() => void>()
  private frame = 0
  private timer: ReturnType<typeof setTimeout> | undefined
  private written: string | null
  private readonly dates: string[]
  private readonly write: (day: string) => void

  constructor(
    dates: string[],
    row: number,
    asked: string | null,
    write: (day: string) => void
  ) {
    this.dates = dates
    this.now = { row, playing: false }
    this.written = asked
    this.write = write
  }

  get = () => this.now

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private set(next: Partial<Now>) {
    const now = { ...this.now, ...next }
    if (now.row === this.now.row && now.playing === this.now.playing) return
    this.now = now
    this.listeners.forEach((listener) => listener())
  }

  private save = () => {
    clearTimeout(this.timer)
    this.timer = undefined
    const day = this.dates[this.now.row]
    if (day === this.written) return
    this.written = day
    this.write(day)
  }

  /** The visitor picks a day. That also stops the playing. */
  go(row: number) {
    this.stop()
    this.set({
      row: Math.max(0, Math.min(this.dates.length - 1, Math.round(row))),
      playing: false,
    })
    clearTimeout(this.timer)
    this.timer = setTimeout(this.save, SETTLED_MS)
  }

  /** The address changed by another hand: the Back button, or a link. */
  follow(asked: string | null, row: number) {
    if (asked === this.written) return
    this.dispose()
    this.written = asked
    this.set({ row, playing: false })
  }

  setSpeed(speed: Speed) {
    this.speed = speed
  }

  play() {
    const last = this.dates.length - 1
    this.stop()
    this.set({ row: this.now.row === last ? 0 : this.now.row, playing: true })
    let before: number | null = null
    let owed = 0
    const step = (time: number) => {
      // After a hidden tab, go on from the same day and not from where it could have been.
      if (before !== null)
        owed += (Math.min(time - before, 250) / 1000) * this.speed
      before = time
      const days = Math.floor(owed)
      if (days > 0) {
        owed -= days
        const row = Math.min(last, this.now.row + days)
        this.set({ row, playing: row < last })
        if (row === last) return this.save()
        this.timer ??= setTimeout(this.save, PLAYING_MS)
      }
      this.frame = requestAnimationFrame(step)
    }
    this.frame = requestAnimationFrame(step)
  }

  pause() {
    this.stop()
    this.set({ playing: false })
    this.save()
  }

  private stop() {
    cancelAnimationFrame(this.frame)
  }

  /** The view is closing. Its address belongs to another view now, so nothing is written. */
  dispose = () => {
    this.stop()
    clearTimeout(this.timer)
    this.timer = undefined
    this.set({ playing: false })
  }
}

export const useNow = (clock: Clock) =>
  useSyncExternalStore(clock.subscribe, clock.get)
