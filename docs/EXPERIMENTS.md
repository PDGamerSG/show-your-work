# Experiment register

Every test in the Lab, what it asked and what came out. Failures stay in the list. All of it was done on 28 December 2026, after the final result, on years we had used before. Nothing here proves an edge, and nothing here changed a rule, a trade or a verdict.

Each list of things to try was fixed before its results. The commit history cannot show that, because code and results went in together. An independent check rebuilt all 68 rules, all ways to sell and all currency months with its own code, and they matched.

"Practice" is 2005 to 2016. The "final test" is 2017 to 2026. Our own system made -7.3% and +12.4%, after costs and above cash.

| No. | Question | Answer |
|---|---|---|
| 1 | Would a textbook rule do better? | No. The best of 68 in practice made 16.2%, then lost 20.2% |
| 2 | Can a model learn the rule? | Not here. Two learned rules lost 5.7% and 6.7% in the final test |
| 3 | Is there a better way to sell? | None of 13 other ways was clearly better or worse than ours |
| 4 | Does winning more often make more money? | Not reliably. It went with less money in practice and with more in the final test |
| 5 | Do our opening days beat other days? | Not in the stricter test. It depends on how you test |
| 6 | Do currencies have good and bad months? | 8 of 108 stood out in practice. None stood out again |
| 7 | Does the turn of the month pay? | No. It lost 5.8% and 5.6% after costs |
| 8 | Should we wait after a central bank changes its rate? | It did not help. Luck can explain the difference |
| 9 | Can simple checks stop a bad order? | 9 of 14 kinds of fault every time, and those 9 are built to break one check. A wrong side on a new position never |
| 10 | Can news be used without letting it trade? | Yes, by design. This tests the limits and not profit |
| 11 | Is the system ready for real money? | No. 3 of 12 checks are met |
| 12 | Does running several systems side by side help? | It made falls smaller than the average system's. It did not earn more |

Run `uv run lab` to repeat them all, or name one: `uv run lab selling`.

## 1 and 2. Textbook and learned rules

**Question.** Do textbook rules work on our nine currencies, and can practice pick the good ones?

**Method.** 66 fixed rules in ten families, and two rules that learn from earlier years each January. All were listed before any result and traded with our engine, sizes, stop and costs. We chose on practice and judged on the final test. Each January we also took the rule with the best record so far. White's reality check asks how good the best of 68 would look if none had skill.

| | Practice | Final test |
|---|---|---|
| Best rule in practice: price against its 150-day average, checked monthly | +16.2% | -20.2% |
| Middle rule | -4.3% | -10.4% |
| Rules that made money | 18 of 68 | 4 of 68 |
| Learned from our five votes | -1.7% | -5.7% |
| Learned from our five readings | +1.2% | -6.7% |
| The same five votes with equal weights, nothing learned | -9.1% | -2.7% |

**Answer.** No. None of the ten best in practice made money later, and the order of the rules in one period says nothing about the other (rank link -0.05). From 2006 to 2026, a new winner each January lost 24.4%, the middle rule lost 11.1% and our system made 1.0%. The best of 68 lucky rules would do as well as the best real one in 98 of 100 redrawn histories for practice, and in 99 for the final test. On signals with no skill, the luck test gave a false alarm in 4.9% and 6.6% of tries, where 5% is right.

**Our place.** Beside these rules our system came 47th in practice and first in the final test. That does not prove skill, for the same reason.

**Limits.** 13 rules hit our 20% loss limit in the final test and stopped, so the order among the last ones means little. The cost of changing rules in January is not counted.

## 3, 4 and 5. When to sell

**Question.** Does another way to sell beat our exit?

**Method.** We kept our entries, bet sizes, stop, costs and limits. The 13 other ways were listed first: eight holding times from 1 to 252 fixings, three gains and two falls from the best price. For each, we redrew the daily difference from our own exit in blocks, and corrected for 26 comparisons.

| Way to sell | Practice: won | Return | Final test: won | Return |
|---|---|---|---|---|
| Ours | 38% | -7.3% | 48% | +12.4% |
| Sell at a gain of 1% | 52% | -9.4% | 56% | +14.2% |
| Hold for 21 fixings | 45% | -6.8% | 57% | +18.2% |

**Answer.** No difference passed. The way that won most often came 9th of 14 by money in practice and first in the final test. Holding for one fixing cost 7.1% and 4.8% of the balance in orders. Holding for 252 cost 1.1% and 0.8% in orders, but 2.7% and 3.9% in the yearly charge for an open position.

**Opening days.** We moved all our entries together to other days. With every possible move, 0 of 16 tests passed. If we leave out moves of less than about a year, as the published factor tests do, 4 passed, all in the final test. We added the stricter version after seeing the first answer, because trades from neighbouring days are nearly the same trade.

## 6, 7 and 8. Seasons and rate news

**Question.** Does the calendar, or a central bank's rate change, tell us when to trade?

**Method.** Nine currencies by twelve months. The last fixing of a month and the first three of the next. Moves before and after rate changes. Two versions of our system that wait for five fixings after a change.

**Answer.**
- 8 of 108 pairs stood out in practice, where luck gives about 5.4. One passed the correction: the pound in April, +2.1% on average. It then made +0.4%. The order of the months in one period says almost nothing about the other (rank link -0.16).
- The turn of the month was 0.011% and 0.017% a day better than other days. Both ranges include zero.
- After a rate change, 2 of 12 ranges leave out zero, where luck gives about 0.6. Neither had the same direction in the other period.
- Opening nothing new after a change made -7.6% and +12.0%. Closing as well made -12.0% and +8.9%.

**Limits.** Our file shows a rate from the day it starts and not from the day it is announced. It does not hold what the market expected. We left out rounding crumbs in the Australian rate and two gaps in the yen rate. We chose those filters after seeing the list of changes and before any return.

## 9. The order desk

**Question.** Can simple checks stop a bad order before it goes out?

**Method.** Eleven checks in a fixed order, with limits from [rules.toml](../rules.toml) where it has them. We ran all 1,919 published orders through them. Then we planted 14 kinds of fault, each in every real order that it fits.

**Answer.** No real order was stopped. That is a weak test, because the system already keeps most of these limits. Nine kinds of fault were stopped every time. Each of those is built to break one check, so this shows that the check works and not that the desk is safe. These got through: a wrong side on a new position (all 950), an order half as large again (788 of 950), the same order with a new number (612 of 1,918), a price upside down (82 of 950, where the price is near one dollar) and an order ten times too large (9 of 1,918, where the right order was very small). Our first try used 200 orders for each fault and missed those nine, so it said ten kinds were always stopped. A runaway loop sends up to 18 orders before it is stopped.

**Limits.** It is a simulation. It has no broker, no account and no network.

## 10. The news desk

**Question.** Can news be used without letting it trade?

**Method.** Made-up cards only. Plain code checks a card, works out the trust from who owns the sources, and looks up one action: do nothing, open nothing new, or half size. A sceptic can only soften it. We tried 6,860 mixes.

**Answer.** News made no position bigger and never cut one by more than half. The locked diary shows a careless edit. A full rebuild shows only against a fingerprint that somebody else kept. So we do not use such a diary as proof of our results.

**Limits.** The code knows who owns a source. It does not know if the source is right. Made-up news cannot show a return.

## 11. Ready for real money?

Not ready. See [Before any real money](BEFORE_REAL_MONEY.md) for the list, and for how a next year should look.

## 12. Several systems side by side

**Question.** Does it help to split the money over several systems, and can practice tell you how?

**Method.** Fourteen systems and cash, each in its own account with our engine, costs and limits. One rule for each textbook family, the middle one of its list and not the best one. The money is set back to its split each month. We compared six ways to split, and 1,000 random splits.

| | Practice | Final test |
|---|---|---|
| Our system alone | -7.3% | +12.4% |
| Equal parts of all 14 | -4.6% | -7.8% |
| The split that was best in practice | +5.7% | -8.3% |
| Random splits that it beat, by return | 1,000 of 1,000 | 446 of 1,000 |

**Answer.** Equal parts fell 5.0% and 8.6% at most, where the 14 systems fell 12.4% and 13.8% on average. A mix earns about the average of its members, so it did not earn more. The best split of practice was an ordinary one later.

**Limits.** Moving money between accounts is free here. Orders that would cancel out in one joint account are not counted.

## Try your own

`uv run lab rule my_rule.py` puts a rule of yours through the same checks: [Add a rule in five minutes](ADD_A_RULE.md). The dashboard has a builder that does it in the browser.

## Where the ideas came from

Most come from an earlier project that tests ideas on Indian shares with pretend money. [What we took from it and what we left out](research/trading-lab.md).
