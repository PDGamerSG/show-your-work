# What we said before looking

Written before any result was computed, for the development or the final period.

**Final period:** 2 January 2017 to 24 December 2026. **Development:** 3 January 2005 to 30 December 2016.

| # | Claim | Passes if |
|---|---|---|
| 1 | The system makes money after costs | Average daily return above zero, and the lower end of its 95% range is above zero |
| 2 | Each factor helps | Verdict is "Better than luck" after correcting for five tries |
| 3 | Risk limits work | No order breaks a limit, every pause starts and ends on the right day, both sets of books agree |
| 4 | The monthly target is realistic | At least half of the months reach +0.33% |
| 5 | The result survives higher costs | Profit stays above zero at twice the cost |

Each claim is reported on its own, pass or fail.

## What we expect

- Claim 3 passes. Claims 1 and 2 probably fail. Published currency-factor returns shrank after 2008, and ten years can only reliably detect a strategy with a yearly Sharpe ratio near 0.8.
- With no skill at all, about 44% of months would still reach the target. At a Sharpe ratio of 0.5 it is about 50%.

## Choices that are ours, not the papers'

The 0.50% interest gap, the 5% value gap, the 1.5 storm ratio, the whole Crowd rule, the two-vote threshold, the exit rule, the 5-sigma stop, and all risk limits. They were set once, by judgement.

## Rules for ourselves

- No setting changes to improve a result, in either period.
- A bug may be fixed at any time. Each fix that changes results is listed below with what we had already seen.
- The final test runs once. If a bug is found afterwards, both results are published.

## Changes after this file was first written

All of these were made on 28 December 2026, after seeing the development result (a loss of 7.4%) and before opening the final period.

1. **Crowd's three-year window.** The code counted 156 reports, even when missing weeks stretched them over eight years. That broke the design. A broken stretch now gives no view. The loss moved from 7.4% to 7.3%. Found by an independent rebuild of the whole backtest.
2. **Storm's fakes.** Moving Storm's votes in time could make a fake storm agree with Carry, which the real one never does. Fake storms now vote against Carry on their new day. This made Storm's own test harder, not easier: with fix 1, it now beats 982 of 999 instead of 997, and the verdict drops to "Can't tell".
3. **One lucky year.** We now show how much of each gain came from its best year, because most of Storm's came from late 2008. It is information only and does not change a verdict.
