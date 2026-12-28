# The brief, line by line

What Problem 1 asks for, and where to find it. Page links open the right section.

| The brief asks for | Our answer | Code or file | On the page |
|---|---|---|---|
| Five factors, with a reason for each | Trend, Carry, Value, Storm and Crowd | [factors.py](../src/showwork/factors.py), [FACTORS.md](FACTORS.md) | [Factors](https://trademaster.pallabdas.me/#factors) |
| Show whether each one helped | Each factor against 999 fakes, removed, alone, and its fair share. One did better than luck in the final test | [evidence.py](../src/showwork/evidence.py) | [The lineup](https://trademaster.pallabdas.me/#lineup) |
| A clear decision, with the reason for each trade | BUY at +2 net votes, SELL at -2, otherwise STAY OUT. Every decision has a sentence | [engine.py](../src/showwork/engine.py), [explain.py](../src/showwork/explain.py) | [One day](https://trademaster.pallabdas.me/#day) |
| Entry rule | Two net votes. The order fills at the next daily price | [rules.toml](../rules.toml) `[decision]` | [One day](https://trademaster.pallabdas.me/#day) |
| Exit rule | Close when the net vote no longer leans our way, or at a stop five normal daily moves away | [engine.py, `plan_exits`](../src/showwork/engine.py#L206) | [Your own trade](https://trademaster.pallabdas.me/#your-trade) |
| Position size | The smallest of three: 0.5% planned loss at the stop, 2% loss in a sudden jump, 30% of the balance | [risk.py, `wanted_size`](../src/showwork/risk.py#L9) | [One day](https://trademaster.pallabdas.me/#day) |
| A profit target | 0.33% a month. Missed: 31 of 120 months reached it | [rules.toml](../rules.toml) `[target]` | [Results](https://trademaster.pallabdas.me/#results) |
| Maximum loss for each trade | 0.5% planned, about 2% in a jump. The worst trade in the final test lost 0.75% | [risk.py](../src/showwork/risk.py) | [Crashes and limits](https://trademaster.pallabdas.me/#risk) |
| Maximum loss overall | Half size after a 6% fall, everything closed after 12%, stopped for good after 20%. Also 1.5% in a day and 4% in a month. Tested with bigger bets, because ours never reached the last two falls | [risk.py, `Ladder`](../src/showwork/risk.py#L53) | [Crashes and limits](https://trademaster.pallabdas.me/#risk) |
| Trading costs | 2 to 5 hundredths of a percent for each order, doubled before 2010, plus a yearly charge for open positions. Tested at 0 to 3 times | [rules.toml](../rules.toml) `[costs]` | [Results](https://trademaster.pallabdas.me/#results) |
| Data kept unseen until the final test | This system ran once on 2017 to 2026 after the freeze. An earlier experiment overlapped 2017. [Check without that year](#reproduce-the-two-checks) | [freeze.json](../freeze.json), [receipt](../final_receipt.json), [PREREGISTRATION.md](PREREGISTRATION.md) | [Results](https://trademaster.pallabdas.me/#results) |
| One product, one market | Foreign exchange, against the US dollar. Nine currencies, one account | [data](../data/README.md) | |
| Historical or simulated data only, no real money | The system and its test use past data only. Visitors trade at simulated prices with fake money. One section of the practice exchange shows live prices, to watch only, and nothing uses them | [EXCHANGE.md](EXCHANGE.md) | [Practice exchange](https://trademaster.pallabdas.me/dashboard/#/exchange) |
| At least two years of daily data | 22 years traded, 28 years loaded | [data](../data/README.md) | |
| Bonus: a factor of our own | Crowd. A crowded room with one door: being crowded is not the danger, people starting to leave is. Built from the US regulator's weekly trader reports | [factors.py, `_crowd`](../src/showwork/factors.py#L66) | [Factors](https://trademaster.pallabdas.me/#factors) |
| Working code with setup | `uv sync`, then no internet needed | [README](../README.md#quick-start) | |
| Backtest report | Profit by period, win rate, largest fall and results against the target | [Final test](../reports/final.md), [practice](../reports/development.md) | [Results](https://trademaster.pallabdas.me/#results) |
| One page with design, limits, what was left out, AI log | | [One-page summary](../submission/one-page.pdf), [AI log](AI_LOG.md) | |
| A short demo | A [video of 2:25](https://youtu.be/0PdsGRZP7GA), a one-minute tour of seven stops, and a dashboard to try everything | [web/src/dashboard](../web/src/dashboard) | [Dashboard](https://trademaster.pallabdas.me/dashboard/) |
| Finalists explain the code and make a small change | Fifteen likely questions with short answers, and changes with the result to expect | [QUESTIONS.md](QUESTIONS.md), [CHANGING_IT.md](CHANGING_IT.md) | |

## Reproduce the two checks

From the repository root, run the following commands. They leave the official test and its receipt unchanged.

```bash
uv run showwork verify --period final
uv run pytest -q tests/test_afterwards_risk.py tests/test_leaving_out.py
```

- [Without 2017](https://trademaster.pallabdas.me/dashboard/#leaving-out) uses the existing daily returns. The average remains positive but the interval includes zero. Cutting out returns cannot erase what was known earlier.
- [Net dollar exposure](https://trademaster.pallabdas.me/dashboard/#risk) groups consecutive trading days above the 75% entry cap. Compare the plan at the previous prices with actual exposure after each fill. The tests reconstruct the positions and account for every day in the [published list](../web/public/data/final/limits.json).

Both checks were made after seeing the result. The [original report](../reports/final.md) stays unchanged so its receipt can still be verified.
