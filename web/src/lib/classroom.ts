import type { SchoolClass } from "./types"

/** Average growth of the classes with the label, minus the average of the rest. */
export function gap(classes: SchoolClass[], labels: boolean[]): number {
  const average = (label: boolean) =>
    averageGrowth(classes.filter((_, i) => labels[i] === label))
  // Rounded, so that equal gaps count as ties, as they do in classroom.py.
  return Number((average(true) - average(false)).toFixed(9))
}

export function averageGrowth(classes: SchoolClass[]): number {
  return classes.reduce((sum, c) => sum + c.growth, 0) / classes.length
}

/** The same labels in a random order. The scores do not move. */
export function shuffled(
  labels: boolean[],
  random: () => number = Math.random
): boolean[] {
  const deck = [...labels]
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}

/** 2.46 -> "+2.5" */
export function points(x: number): string {
  const text = Math.abs(x).toFixed(1)
  if (text === "0.0") return text
  return `${x < 0 ? "−" : "+"}${text}`
}

/** Where a value sits between two ends, as a CSS percentage. */
export function place(x: number, [low, high]: [number, number]): string {
  const share = (x - low) / (high - low)
  return `${(Math.min(1, Math.max(0, share)) * 100).toFixed(2)}%`
}
