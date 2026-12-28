/** What a new visitor reads first. guide.test.ts compares every number here with the saved results. */

/** The block on top of a part of the test. */
export interface Brief {
  /** What we did. */
  did: string
  /** What a plain backtest leaves out, and how we came out against it. */
  better: string
  /** The words of Problem 1 that this part answers. */
  asked: string
  /** How this part meets them. */
  answer: string
}

export const BRIEFS: Record<string, Brief> = {
  five: {
    did: "We chose five factors, each with a plain reason. Then we made 999 fakes of each one by moving its votes to the wrong dates.",
    better:
      "A plain backtest shows profit and stops. We ask if luck does as well. In the final test only Value clearly beat its fakes, and we say so.",
    asked:
      "Tell us why you chose each one, and use your backtest to show whether it helped.",
    answer:
      "Each factor has its reason and its verdict. Crowd is our own idea, for the bonus.",
  },
  decisions: {
    did: "Every day the five factors vote on nine currencies. Two net votes mean BUY or SELL. Anything less means STAY OUT.",
    better:
      "No black box. Each decision shows its votes, its reason, its size and what would have changed it. You can change a vote yourself.",
    asked:
      "Combine the factors into a clear decision, with the reason for each trade.",
    answer:
      "All 950 trades have a reason, an entry rule, an exit rule and a size rule.",
  },
  result: {
    did: "We built on 2005 to 2016, froze every rule, then opened 2017 to 2026 once. It lost 7.3% in practice and made 12.4% in the final test.",
    better:
      "With the same amount invested, we beat three simple choices in the final test, and lost to all three in practice. Luck could still explain our result.",
    asked:
      "Test the decision system and strategy on historical data, including trading costs. Keep some data unseen until the final test.",
    answer:
      "We froze the rules before the final test. An earlier dollar-yen experiment also used 2017. Removing that year still leaves the result uncertain.",
  },
  risks: {
    did: "Each trade plans to lose at most 0.5% of the balance. The account cuts its bets after a 6% fall, pauses after 12% and stops for good after 20%.",
    better:
      "Our two largest limits never fired, so we could not say that they work. We made every bet three times as large on the practice years, and then every limit fired.",
    asked:
      "Set a daily, weekly or monthly profit target, plus a maximum loss per trade and overall.",
    answer:
      "All three are set. The largest fall in the final test was 5.7%, and the worst trade lost 0.75%.",
  },
  checks: {
    did: "We scrambled the future at 226 dates and ran the system again. No earlier decision changed.",
    better:
      "We also tested the test. We planted two cheats that look ahead, and it caught both at every date.",
    asked: "Keep some data unseen until the final test.",
    answer:
      "A decision that sees the future breaks that rule. We found none that did.",
  },
  lab: {
    did: "After the final test we tried other ideas on the same data: 68 textbook rules, 13 ways to sell, seasons and an order desk.",
    better:
      "In the final test, none of the 68 textbook rules made more than our system. In practice, 46 of them did.",
    asked: "Tell us what you left out and why.",
    answer:
      "These are the ideas we left out, each with its result. None of them changed our system.",
  },
  book: {
    did: "We built a small order book with made-up orders, to show who takes the other side of a trade and at what price.",
    better:
      "A simple backtest assumes a perfect price. We show how much worse a price can get before our profit is gone: 9 hundredths of a percent on every order.",
    asked:
      "Test the decision system and strategy on historical data, including trading costs.",
    answer:
      "It tests our costs against worse prices. The backtest itself does not use the made-up orders.",
  },
}

/** One plain line for each tool and each section, by the id in its address. */
export const ABOUT: Record<string, string> = {
  overview:
    "The balance, the open positions and the votes on any day. Move through the years and watch them change.",
  trades:
    "All 950 trades in one table. Search and sort them, or open one to read its bill and its reason.",
  builder:
    "Switch factors on and off and set your own sizes and stops. The test runs again in your browser.",
  shock:
    "Make a currency jump on any past day. See the loss and what the limits do next.",
  mix: "Split the money between several systems. See if a mix does better than one.",
  exchange:
    "Buy and sell at simulated prices with fake money. You can also look up past prices or watch live ones.",

  factors:
    "Why we chose each factor, what it earned and how many fakes it beat.",
  team: "Choose your own factors on the practice years, lock them in, then see the final test.",

  lineup: "One real factor hides among its fakes. Try to find it.",
  day: "Any past day and currency: the five votes, the answer, the size and the reason.",
  trade: "One trade from the first vote to the last cent.",
  "your-trade":
    "Draw a price yourself and see how the rules choose the size and the way out.",
  calls:
    "Five hidden days. You decide, then compare yourself with the system and a coin.",

  results:
    "Profit, largest fall, win rate, costs and the target, for practice and the final test.",
  markets: "What each of the nine currencies added or lost.",
  tuning:
    "Turn the settings until the past looks good. Then see what they did next.",
  "leaving-out":
    "The result again without one currency, one year or the best trades.",
  money:
    "Where the profit came from: price, interest and costs, for each factor.",

  dollar:
    "Nine currencies can still be one bet on the dollar. This shows how much.",
  risk: "Famous crashes, how close we came to each limit, and the trades we refused.",
  "rules-off":
    "Switch off one risk rule at a time and see if it earned its place.",
  "fire-drill": "The same votes with bigger bets, to see each loss limit fire.",
  drills:
    "Failures that cost other people money, replayed with and without our controls.",
  waiting:
    "Pick a start day and see how long you would have waited to be ahead.",

  peek: "Scramble the future at any date and check that no earlier decision changes.",
  noticing: "How good a system must be before a test this long would notice.",
  classrooms: "The same luck test on three made-up school programmes.",

  textbook: "68 well-known trading rules, tested the way we tested ours.",
  selling: "13 other ways to close a trade, compared with ours.",
  calendar:
    "Do currencies have good months? What happens around interest rate news?",
  desk: "Put a fault into a real order and see which check stops it.",
  news: "Made-up news cards. News can make a position smaller, never bigger.",
  ready: "12 checks to pass before anybody uses real money. We meet 3.",

  "order-book":
    "Place an order among made-up ones and see who you trade with, and at what price.",
}

/** How we judged our own system. Each answer stands beside its bad side. */
export const TESTS: {
  question: string
  test: string
  result: string
  verdict: "Yes" | "No" | "Not sure"
  section: string
}[] = [
  {
    question: "Did it work on years nobody had tuned it for?",
    test: "We froze this system before testing 2017 to 2026. A different experiment had already used 2017.",
    result:
      "It made 12.4% after costs. The likely yearly average is -0.4% to +2.8%. That includes zero, so it can be luck.",
    verdict: "Not sure",
    section: "results",
  },
  {
    question: "Is it better than something simple?",
    test: "We compared it with three simple choices at the same amount invested.",
    result:
      "It beat all three in the final test. It lost to all three in practice.",
    verdict: "Not sure",
    section: "results",
  },
  {
    question: "Is it better than other known rules?",
    test: "We ran 68 textbook rules on the same years, with the same costs.",
    result:
      "In the final test none of them made more than ours. In practice 46 did. The best one in practice made 16.2%, then lost 20.2%.",
    verdict: "Not sure",
    section: "textbook",
  },
  {
    question: "Did we avoid tuning it to the past?",
    test: "We tried 729 settings that we could have picked, after the final test.",
    result:
      "The best one made 15.6% in practice, then lost 14.5%. We fixed our settings before we saw a result.",
    verdict: "Yes",
    section: "tuning",
  },
  {
    question: "Is it free of numbers from the future?",
    test: "We scrambled every later number at 226 dates.",
    result:
      "No earlier decision changed. Two cheats that we planted were caught every time.",
    verdict: "Yes",
    section: "peek",
  },
  {
    question: "Does it survive higher costs?",
    test: "We ran it again at twice the trading costs.",
    result: "The final test still made 9.3%.",
    verdict: "Yes",
    section: "results",
  },
  {
    question: "Did it reach its target?",
    test: "We aimed for 0.33% a month, set before any result.",
    result: "31 of 120 months reached it.",
    verdict: "No",
    section: "results",
  },
]

/** Problem 1, line by line. `see` is the section or the tool that answers it. */
export const ASKED: { asked: string; ours: string; see: string }[] = [
  {
    asked: "Five factors, and why you chose each one",
    ours: "Trend, Carry, Value, Storm and Crowd, each with its reason.",
    see: "factors",
  },
  {
    asked: "Show whether each factor helped",
    ours: "Each one against 999 fakes. One clearly beat luck in the final test.",
    see: "lineup",
  },
  {
    asked: "A clear decision, with the reason for each trade",
    ours: "BUY, SELL or STAY OUT, and a sentence that says why.",
    see: "day",
  },
  {
    asked: "Entry, exit and position size rules",
    ours: "Enter at two net votes. Leave when the votes turn or at the stop. The smallest of three sizes wins.",
    see: "your-trade",
  },
  {
    asked: "A profit target",
    ours: "0.33% a month. We missed it in most months.",
    see: "results",
  },
  {
    asked: "A maximum loss per trade and overall",
    ours: "0.5% planned for each trade. The account stops for good after a 20% fall.",
    see: "risk",
  },
  {
    asked: "A backtest with trading costs",
    ours: "22 years of daily prices, with costs on every order.",
    see: "money",
  },
  {
    asked: "Some data unseen until the final test",
    ours: "This system ran once on 2017 to 2026. See the separate check excluding the overlapping year, 2017.",
    see: "leaving-out",
  },
  {
    asked: "One product, one market",
    ours: "Foreign exchange: nine currencies against the US dollar.",
    see: "markets",
  },
  {
    asked: "Bonus: one factor of your own",
    ours: "Crowd. It follows large traders as they start to leave a crowded bet.",
    see: "factors",
  },
  {
    asked: "Past or simulated data only, no real money",
    ours: "The system uses past data only. Visitors trade with fake money.",
    see: "exchange",
  },
]
