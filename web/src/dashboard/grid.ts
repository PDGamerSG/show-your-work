/**
 * For a chart grid without upright lines. The library works those out all the same, before it
 * knows our axes, and measures a text for each. Every measure makes the browser lay out the
 * whole page again. In a tool with large tables that took longer than all the rest.
 */
export const noUprightLines = {
  vertical: false,
  verticalCoordinatesGenerator: (): number[] => [],
}
