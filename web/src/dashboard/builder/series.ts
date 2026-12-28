/** Small tools for tables that run day by day: day t of column j is at t * width + j. */

/** The average of the last `window` days, today included. A gap in them gives NaN. */
export function trailingMean(
  values: Float64Array,
  window: number,
  width = 1
): Float64Array {
  const result = new Float64Array(values.length).fill(NaN)
  const days = values.length / width
  for (let j = 0; j < width; j++) {
    let sum = 0
    let lost = 0 // what rounding took away, so a long sum stays exact
    let gaps = 0
    const add = (x: number, sign: number) => {
      if (Number.isNaN(x)) {
        gaps += sign
        return
      }
      const y = sign * x - lost
      const next = sum + y
      lost = next - sum - y
      sum = next
    }
    for (let t = 0; t < days; t++) {
      add(values[t * width + j], 1)
      if (t >= window) add(values[(t - window) * width + j], -1)
      if (t >= window - 1 && gaps === 0) result[t * width + j] = sum / window
    }
  }
  return result
}

/** How much each value changed over `back` days, as a share. */
export function change(
  values: Float64Array,
  back: number,
  width: number
): Float64Array {
  const result = new Float64Array(values.length).fill(NaN)
  const shift = back * width
  for (let i = shift; i < values.length; i++)
    result[i] = values[i] / values[i - shift] - 1
  return result
}

/** Rounding noise at a border does not count as past it. */
export const above = (value: number, border: number) =>
  value - border > Number.EPSILON
