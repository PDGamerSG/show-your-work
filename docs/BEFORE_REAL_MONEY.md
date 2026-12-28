# Before any real money

**TradeMaster is not ready. 3 of 12 checks are met.** Nothing in this repository can place a real order. This is not advice.

This is the bar we would hold any system to. Every row must read "met" first, and a row stays met only while it is still true. We wrote it on 28 December 2026, after both results were known. So it proves nothing new. It says plainly what is missing.

The page shows the same list: [Before real money](https://showyourwork.pallabdas.me/#ready). Run `uv run lab ready` to work it out again.

## The checks

"Practice" is 2005 to 2016. The "final test" is 2017 to 2026. All returns are above cash.

### The evidence

| Check | How to see it | State | Where we are |
|---|---|---|---|
| The likely range of the yearly average is above zero, in both periods | [Final report](../reports/final.md) | not met | The range is -0.4% to +2.8% in the final test, and -2.0% to +0.9% in practice. |
| The profit survives without its few best trades | [Leaving one out](https://showyourwork.pallabdas.me/#leaving-out) | not met | Without its 10 best of 382 trades, the final test lost $13,968. This is a hard check: without the 10 worst as well, it made $46,329. |
| Every factor beats luck, with all five tries counted, in both periods | [The lineup](https://showyourwork.pallabdas.me/#lineup) | not met | 1 of 5 factors did in the final test (Value), and 0 of 5 in practice. |
| The final profit survives twice the costs | [Final report](../reports/final.md#if-trading-cost-more) | met | At twice the costs the final test returned +9.3%. The practice years lost money at our own costs, and returned -12.6% at twice. |
| The final profit survives orders filled up to a week late | [Results](https://showyourwork.pallabdas.me/#results) | met | With orders 1 to 5 trading days late, the final test returned between +1.8% and +11.9%. At 9 days late it returned -0.3%. Stops still acted on time. |
| The prices are ones we could really trade at | [What we know about fills](research/fills.md) | not met | We use 1 reference rate a day for each of 9 currencies. The central bank that publishes them advises against trading on them. |
| A record of 12 new months that nobody had seen | A dated record, added to each day | not started | 0 of 12 months. This hackathon allows only past or made-up data. |

### The machinery

| Check | How to see it | State | Where we are |
|---|---|---|---|
| No order breaks a risk limit | [Crashes and limits](https://showyourwork.pallabdas.me/#risk) | met | No order broke a limit in either period. Limits apply to new orders only: after a position closed, the bet on the dollar reached 94.1% of the balance, past its 75% limit. |
| A practice account matches our record every day | The account beside the record | not started | 0 days compared. We have no practice account. |
| The stop switch works on a practice account | [The order desk](https://showyourwork.pallabdas.me/#desk) | not started | 0 tests on a practice account. The order desk in the Lab uses only made-up orders. |

### The owner's own steps

| Check | How to see it | State | Where we are |
|---|---|---|---|
| The owner has written down the largest loss they accept | The owner's own note | not started | No amount is written. The largest tested fall was 11.1%. If every open position had jumped against us at once, it could have been 14.1%. |
| A qualified adviser has looked at it | The adviser's answer | not started | No adviser has looked at it. |

## How a next year should look

If the system behaves as it did in the tests, a next year should land among the 22 tested years.

| | Calendar years | Any 252 daily prices in a row |
|---|---|---|
| Lowest | -5.4% | -6.2% |
| Lower quarter | -1.6% | -1.3% |
| Middle | +0.1% | -0.3% |
| Upper quarter | +1.5% | +1.1% |
| Highest | +5.0% | +6.0% |
| Lost money | 11 of 22 | 2,792 of 5,124 |

2026 is not a full year. It stops on 24 December, after 252 daily prices. The other years have 255 to 258. We keep it, because 252 is what we call a year everywhere else. Without it, the highest year is +3.8%. The stretches in the last column overlap, and none crosses from one period to the other.

We fixed these readings on 28 December 2026, before any next year.

| A calendar year that ends | What it means |
|---|---|
| below -5.4% | Worse than every tested year. Stop, and look for a fault. It can also be chance. |
| from -5.4% to -1.6% | A poor year, but the tests had years like it. Check that every order matches the record. |
| from -1.6% to +1.5% | An ordinary year. Years like this made money and lost money in the tests. |
| from +1.5% to +5.0% | A good year, but the tests had years like it. It is no reason to trade larger. |
| above +5.0% | Better than every tested year. Look for a fault before you trust it. |

**Landing inside the band proves nothing about an edge.** We made 9,999 years with the same daily swings and no average gain. 96% of them landed inside the band too.

A year outside the band can also be chance. If nothing changed, the next year still has about 1 chance in 23 of being the lowest one.

**How long would a record have to be?** Take a good system, with a Sharpe ratio of 0.5 chosen in advance. It needs about 31 years to have an 80% chance of passing a test for luck. After one year the chance is about 7%. We do not work this out from our own result, because that would only repeat the result. So twelve new months cannot show an edge. A bad year is a reason to look for a fault, and a normal one does not rule a fault out.

## When a practice run must stop

- A calendar year ends below -5.4%, the lowest tested year.
- The balance falls more than 11.1% from its highest point, the largest fall in the tests.
- The account loses 1.5% in one day twice in the same month. In the tests that loss came on 2 days, never twice in one month.
- The account and our record differ, and nobody finds the reason that day.
- An order is refused or a position closes, and no reason is written down.

A person finds the cause first. Nothing starts again by itself.

See also: [how to read the results](HOW_TO_READ_RESULTS.md) and [what we said before looking](PREREGISTRATION.md).
