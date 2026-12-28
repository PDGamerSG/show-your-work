interface Screen {
  /** What it shows, for somebody who cannot see it. */
  alt: string
  size: [width: number, height: number]
}

const WIDE: Screen["size"] = [1770, 930]
const NARROW: Screen["size"] = [1140, 930]
const SMALL: Screen["size"] = [1080, 675]

/** Real pictures of the dashboard, by the id of a tool or a part. scripts/screens.mjs takes them again. */
export const SCREENS: Record<string, Screen> = {
  overview: {
    alt: "The balance of the system over ten years, beside three simple choices",
    size: WIDE,
  },
  trades: {
    alt: "A list of trades with the day, the profit and why each one closed",
    size: NARROW,
  },
  builder: {
    alt: "The result of a system you built, beside ours",
    size: NARROW,
  },
  shock: {
    alt: "A price shock on one day, with the loss at the next two prices",
    size: WIDE,
  },
  mix: {
    alt: "Six ways to split the money, with practice and the final test side by side",
    size: WIDE,
  },
  exchange: {
    alt: "A trading screen with a price chart, an order book and an order form",
    size: WIDE,
  },
  reason: {
    alt: "One decision: sell the yen, with the votes behind it in one sentence",
    size: SMALL,
  },
  five: {
    alt: "The five factors, and how many of its 999 fakes each one beat",
    size: SMALL,
  },
  decisions: {
    alt: "One day: nine currencies, five votes for each, the answer and the size",
    size: SMALL,
  },
  result: {
    alt: "The balance of the system in the final test, against three simple choices",
    size: SMALL,
  },
  risks: {
    alt: "A bar that shows how much of the daily ups and downs was one bet on the dollar",
    size: SMALL,
  },
  checks: {
    alt: "A price line that is real up to a cut and made up after it",
    size: SMALL,
  },
  lab: {
    alt: "68 rules as dots: how each did in practice, and then in the final test",
    size: SMALL,
  },
  book: {
    alt: "An order book with the people who wait to buy and to sell",
    size: SMALL,
  },
}
