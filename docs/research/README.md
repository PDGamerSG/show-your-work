# What we read, and what we did with it

Two rounds of research were done before the final test. Later rounds came after it and could only add checks and tools. Each report lists its sources and marks what was checked, what was second hand, and what is only a guess. The reports are working notes: some quote results from before a bug was fixed. [The development report](../../reports/development.md) has the current numbers.

| Report | What it gave us | What we turned down, and why |
|---|---|---|
| [Market choice](market-choice.md) | Currencies fit buy, sell and stay out | Its own dollar-yen idea lost money in its own test |
| [Data](data.md) | Five official sources we may republish | US funds, Indian shares, VIX: we may not republish them |
| [Factors](factors.md) | Fixed settings from published work | A month-end cash effect: it needs share prices |
| [Currency factors in practice](currency-factors-in-practice.md) | Sources for and against each factor. Storm is Carry's off switch | A second Storm threshold: the rules were already fixed |
| [Statistics](statistics.md) | Fakes, fair share, block bootstrap, Holm | A single "robustness score": it hides the reasons |
| [Risk rules](risk.md) | Three size limits, the drawdown ladder | A permanent stop at 12%: it ends most fair strategies |
| [Risk tools](risk-tools.md) | "One bet or many?" | A reverse stress test: the answer was not useful |
| [Inside big firms](firms.md) | The separate risk check, the failure drills | Copied hedge-fund loss limits |
| [Life of a strategy](strategy-lifecycle.md) | The sealed envelope, Advance, Watch and Retire | A decay alarm: 66% false alarms |
| [Trade review](trade-review.md) | Where the money went, one trade from start to finish | "Best possible exit": hindsight |
| [Engine design](engine-design.md) and [its sources](engine-sources.md) | Time order, two sets of books | A ready-made backtest library: harder to explain |
| [Product](product.md) | The Lineup. Its exercise-book look was built, then replaced by a dark trading look on 28 December | Candlesticks and gauges |
| [Learning](learning.md) | The made-up schools example | A box for uploading real scores |
| [After the test](after-the-test.md) | The sections marked "looked at after the result" | A noise test and other figures that look like proof |
| [Order book](order-book.md) | Best price first, then first come. Cancelling the older order when someone meets their own | Calling the daily fixing an auction: nobody trades in it |
| [Fills](fills.md) | Realistic sizes for the made-up book. Our costs look harsh for a well-priced account | Using a made-up book to defend our costs |
| [Scaling](scaling.md) | One writer for each book, a new journal file at each snapshot | A shared live book: it needs a paid server |
| [Is it skill?](is-it-skill.md) | The dollar against the choice of currency, worse fills, a real order in the book | Splitting the result into calm and stormy years: no stable pattern |
| [Trading lab](trading-lab.md) | The Lab chapter: textbook rules, ways to sell, seasons, an order desk, a news desk, a list before real money | Live prices, broker orders, Indian shares and options: the brief allows one market and past or made-up data |
