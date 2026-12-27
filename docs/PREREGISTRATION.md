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

All of these were made on 28 December 2026, before opening the final period.

**Before any return had been looked at**

0. **Halving a position only once** (00:02). In the first engine, a balance moving back and forth across the 6% line halved the same position again and again. Each position is now halved once. At the time we had seen only the number of trades and blocked orders, not a return. We measured the effect later. At that commit the development return moves from -2.2% to -7.4%. With today's code the same change moves it from -7.8% to -7.3%. Small timing differences decide when the 6% line is crossed, so the exact total is fragile. The conclusion is the same in all four runs: a loss.

**After seeing the development result, a loss of 7.4%**

1. **Crowd's three-year window.** The code counted 156 reports, even when missing weeks stretched them over eight years. That broke the design. A broken stretch now gives no view. The loss moved from 7.4% to 7.3%. Found by an independent rebuild of the whole backtest.
2. **Storm's fakes.** Moving Storm's votes in time could make a fake storm agree with Carry, which the real one never does. Fake storms now vote against Carry on their new day. This made Storm's own test harder, not easier: with fix 1, it now beats 982 of 999 instead of 997, and the verdict drops to "Can't tell".
3. **One lucky year.** We now show how much of each gain came from its best year, because most of Storm's came from late 2008. It is information only and does not change a verdict.
4. **The 44% figure was wrong.** We wrote that a system with no skill would reach the target in about 44% of months. That assumed swings of about 8% a year. This system swings by less than 3%, so the right figure is roughly 25% to 34%. For the same reason claim 4 was close to impossible from the start. The claim stays as written.
5. **How we will read the final test** was added, below.
6. **Where the money went.** The report and the page now split the result into prices, interest, costs and financing, test all five votes together against 999 shifts, replay with each safety rule off, and list Storm's gain storm by storm. These were chosen after seeing the development result. They are information only: no claim, verdict or setting depends on them.

## How we will read the final test

Written on 28 December 2026, after the development result and before the final period is opened.

We read it once, on the last day. The measure is the average yearly return above cash, after costs, with its 95% range from the block bootstrap.

| If the range is | We will say |
|---|---|
| all above 0 | It made money, more than luck explains. |
| all below 0 | It lost money, more than luck explains. |
| across 0 | We can't tell whether it makes money. |
| all below 3.96% a year | The target is ruled out. |
| across 3.96% | The target is still possible. |
| all above 3.96% | It beat the target. |

**How often this misleads.** With no skill at all, we would still say "it made money" about 1 time in 40. With a Sharpe ratio of 0.5, we would say "we can't tell" more often than not.

**Each factor gets a next step in each period.** Advance: "Better than luck", with a fair share above zero. Retire: "No better than luck", with a fair share of zero or less. Watch: anything else. A factor would be promoted only by advancing in both periods. None advanced in development, so none can be promoted on this test. The label never changes a trade.

**Storm needs extra care.** It speaks only in panics. We made 800 random factors with the same rare, bunched timing and ran them through the same test. Luck alone passed 12% of the time (likely range 10% to 15%), not the 5% the test aims for. If Storm passes, we will say this next to it.

**What we already know.** We know markets panicked in 2020. No setting was chosen because of it.

**What we will not do:** move a date, drop a year, change a threshold, or swap a sentence for a kinder one.
