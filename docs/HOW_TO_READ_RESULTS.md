# How to read the results

For any backtest, TradeMaster included. "Practice" is 2005 to 2016. The "final test" is 2017 to 2026.

## Four questions to ask

1. **Did it beat something simple, with the same amount invested?** In the final test we made 12.4%. Buying all nine currencies at the same size lost 8.1%. In practice we lost 7.3% and that simple choice lost 3.0%.
2. **Did it beat luck?** We moved all the votes to the wrong dates, 999 times. The real dates beat 988 of these fakes in the final test, and only 476 in practice.
3. **Did it work on years that nobody used to choose it?** We froze this system before its test. An earlier dollar-yen experiment used 2017. The likely range for the yearly average is −0.4% to +2.8% with all years and −0.73% to +2.54% [without 2017](../README.md#two-checks-after-the-result). Both include zero.
4. **Does it survive costs and delay?** At twice the costs the final test made 9.3%. With orders two days late it made 1.8%.

A "no" to any one of them is enough to doubt a result.

## Words

| Word | Meaning |
|---|---|
| Return above cash | What was made on top of the interest that cash would have earned |
| Fixing | One official price a day. We decide at one and trade at the next |
| Largest fall | The deepest drop from the highest balance so far |
| Win rate | The share of trades that made money. It says nothing about how much |
| Likely range | We redraw the days many times. 95% of the averages land in this range. If it includes zero, luck could explain the result |
| Fake | The same votes on the wrong dates. A real factor should beat its fakes |
| Corrected for five tries | Five factors give luck five chances, so each one must pass a harder test |
| Sharpe ratio | The average yearly gain divided by its usual yearly swing |
| Practice and final test | The years we could look at while we built, and the years we kept locked |

## Traps we have met

| Trap | Example here |
|---|---|
| Trying many settings | The best of 729 mixes of settings made 15.6% in practice. Then it lost 14.5% in the final test, and came 696th |
| Keeping only the winners | The best team of factors in practice made 20.3%. Then it lost 5.4% |
| Forgetting the costs | Practice made 0.5% with no costs, and lost 7.3% with them |
| One good year | 80% of Storm's gain in practice came from 2008. In the final test Storm lost money |
| A few big trades | The 9 best of 382 trades add up to the whole profit of the final test |
| The last day | Four trades were still open when the final test ended. Closing them that day made $53,698, which is 43% of the profit |
| Win rate | Only 48% of trades won in the final test, and it still made money. The average win was $2,404 and the average loss $1,585 |
| The easy yardstick | Holding all nine currencies lost 19.7% in the final test, but it held twice as much as we did. At our size it lost 8.1% |
| Counting one bet as many | We trade nine currencies, but 79% of the daily swings in the final test were one bet on the dollar |
| One lucky delay | In practice, votes sent five days late made 3.9%, and on time they lost 7.3%. That is noise. It is no reason to trade late |
| A fake that is too weak | Storm's first fakes could agree with Carry, which the real Storm never does. With fair fakes it beat 982 of 999, not 997 |
| Using a result to judge itself | We almost wrote "we need 21 years to be sure". That number came from our own result, so it only repeated it |

Where these come from: the [final report](../reports/final.md), the [practice report](../reports/development.md), [what we said before looking](PREREGISTRATION.md) and [what we turned down](research/after-the-test.md).

See also: [before any real money](BEFORE_REAL_MONEY.md).
