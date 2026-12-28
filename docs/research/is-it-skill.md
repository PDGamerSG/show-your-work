# Is it skill? What an expert would still ask

28 December 2026, after the final result was known. We asked what an outside reviewer of a currency strategy checks, then worked out the answers on our own data. Links marked *opened* were read. *Abstract* means only the summary was read.

## What we found

| Question | Who asks it | Our answer | What it means |
|---|---|---|---|
| Did it choose currencies well, or only the dollar's direction? | [Verdelhan](https://conference.nber.org/conf_papers/f70000/f70000.pdf) finds that one dollar factor explains 20% to 84% of daily moves in developed currencies (opened) | Dollar +$202,010, choice of currency -$21,698, before costs. With currencies drawn from a hat, 70% of tries did as well as ours | We found no sign of skill at choosing. The dollar part was small in practice, so it is not proven either |
| When do worse prices end the profit? | US rules ask commodity pools for a [break-even point](https://www.law.cornell.edu/cfr/text/17/4.10) (opened). Ours is a similar idea, not the same figure | 9 hundredths of a percent on every order, on top of our costs | Fine at professional prices. Not at the prices some private customers pay: see [fills](fills.md) |
| Is it only the well-known currency factors? | [Pojarliev and Levich](https://rpc.cfainstitute.org/research/financial-analysts-journal/2008/do-professional-currency-managers-beat-the-benchmark) count as skill only what those factors leave unexplained (abstract) | Simple dollar, carry, momentum and value baskets explain 12% of our monthly swings. What is left is +1.17% a year, too little to tell from luck (t = 1.5) | Not a copy of them, and not proven skill. Our baskets are our own and pay no costs |
| Is the interest rate one a trader could get? | [Du, Tepper and Verdelhan](https://www.haas.berkeley.edu/wp-content/uploads/Du_Tepper_Verdelhan_Nov12_2016_Manuscript.pdf) find that market rates miss the theory by 0.24 points on average (opened) | A dollar rate 0.25 points lower gives 5.9%. One 0.25 points higher gives 13.5% | The size of the profit is fragile. Carry's votes near its line cause it |

The first three are on the page. "12% explained" is easy to read as skill, so the page says next to it that it is not proof. The last is in the weak points in [the design](../DESIGN.md).

## What other order book teachers do

- [Market-Making Sandbox](https://zozo123.github.io/market-making-sandbox/) shows why there is a gap between buyers and sellers.
- [Rotman trader](https://pages.stern.nyu.edu/~jhasbrou/Teaching/POST%202015%20Fall/classNotes/RITIntro.pdf) and [CDA for oTree](https://github.com/domidt/CDA) let a class trade together.
- [Pineify](https://pineify.app/order-book-simulator) and [this article](https://nikhedonia.net/articles/order-book-model) show a moving market, but not the line at each price. Ours shows the line.

We took one idea of our own from this: send a real order into the made-up book.

## Turned down

| Idea | Why |
|---|---|
| Calm years against stormy years | The calmest days made the profit in the final test and lost money in practice |
| How often factors agree | Low overlap, and "Trend plus one more vote" is already on the page |
| A market maker game | Its profits would be invented |

Not checked: other lists of currencies, because we have rates for these ten only. Not run: the same test on another bank's daily rates.
