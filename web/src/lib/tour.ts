interface Stop {
  id: string
  /** The part to read within the section. */
  target: string
  note: string
  /** The first stop in a part of the test opens that part at its top, so a visitor sees where they are. */
  top?: boolean
}

/** Each address opens a section. The parts come in the order of the menu, as far as the story allows. */
export const STOPS: Stop[] = [
  {
    id: "factors",
    target: "factors-title",
    note: "See why we chose each factor, and how it did.",
    top: true,
  },
  {
    id: "lineup",
    target: "lineup-title",
    note: "Pick a curve to see if it beat luck.",
    top: true,
  },
  {
    id: "day",
    target: "day-detail",
    note: "Read the reason for this decision.",
  },
  {
    id: "results",
    target: "results-title",
    note: "Compare practice with the final test.",
    top: true,
  },
  {
    id: "tuning",
    target: "tuning-title",
    note: "See how Trend affects practice.",
  },
  {
    id: "risk",
    target: "risk-title",
    note: "Pick a crash and check the losses.",
  },
  {
    id: "peek",
    target: "peek-title",
    note: "Move the cut and check past decisions.",
    top: true,
  },
]
