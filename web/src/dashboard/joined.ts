/** For tests: puts the files of the two periods back together, as `lab.cli.saved` does. */
export function joined(practice: string, final: string): string {
  const [a, b] = [practice, final].map((text) => JSON.parse(text))
  return JSON.stringify(
    a.periods
      ? { ...a, periods: { ...a.periods, ...b.periods } }
      : { ...a, ...b }
  )
}
