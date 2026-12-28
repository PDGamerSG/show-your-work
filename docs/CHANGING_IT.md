# Making a small change

Every number the system uses is in [rules.toml](../rules.toml). Every rule is one short function.

## A setting

`afterwards try` replays the practice years with the change and compares it with ours. It writes nothing and takes a few seconds.

```bash
uv run afterwards try decision.enter_votes=3
uv run afterwards try sizing.planned_loss=0.0025 sizing.position_cap=0.15
uv run afterwards try "trend.lookbacks=[10, 42, 126]"
```

What to expect, on the practice years:

| Change | Total return | Largest fall | Trades | Why |
|---|---|---|---|---|
| Ours | -7.3% | -11.1% | 568 | |
| `decision.enter_votes=3` | -3.0% | -8.3% | 82 | Three factors rarely agree, so it hardly trades |
| `decision.enter_votes=1` | -10.7% | -17.0% | 1,624 | One vote is enough, so costs pile up |
| `sizing.planned_loss=0.0025` | -4.4% | -7.1% | 573 | Smaller bets, smaller falls |
| `sizing.position_cap=0.15` | -6.3% | -10.2% | 571 | Only one position in five was larger than that |
| `sizing.stop_sigmas=3` | -0.5% | -11.7% | 543 | A closer stop makes positions larger, because the planned loss stays the same: 17% of the balance on average, not 11% |
| `limits.net_dollar=0.5` | -7.0% | -10.9% | 556 | Fewer trades on the same side of the dollar |
| `limits.daily_loss=0.01` | -7.3% | -11.1% | 568 | Days this bad are too rare to change the total |
| `carry.min_gap_pct=1.0` | -7.6% | -11.5% | 608 | Carry votes on 47% of days, not 64%. Trades are shorter: 19 days on average, not 21 |
| `value.min_gap=0.1` | -12.5% | -15.2% | 622 | Value votes on 46% of days, not 72%, so it holds Trend back less often. 2008 and 2016 are much worse |
| `storm.ratio=2.0` | -12.0% | -15.6% | 548 | Storm votes on 0.7% of days, not 4.3%. 2008 is $39,621 worse |
| `crowd.extreme_pct=0.8` | -5.4% | -11.1% | 599 | Crowd votes more often |

A better practice result is not a reason to switch. The page shows why: [How to make the past look good](https://showyourwork.pallabdas.me/#tuning).

## A line of code

Three changes we tried in a copy, with the practice result.

| Change | Where | Result |
|---|---|---|
| Trend counts double | [`run` in engine.py](../src/showwork/engine.py#L344). Replace the line that adds the votes: `nets = (active * np.array([2, 1, 1, 1, 1])).sum(axis=2, dtype=np.int16).tolist()` | -14.3%, 1,424 trades. Trend can now trade alone. `Decision.net_votes` still adds plain votes, so the reason sentence must change too |
| In a storm, nobody votes | [`cast_votes` in factors.py](../src/showwork/factors.py#L80). Stack the votes first, then `votes[readings[3] > rules["storm"]["ratio"]] = 0` | -6.7%, 554 trades |
| Trend compares the price with its average | [`_trend` in factors.py](../src/showwork/factors.py#L18). Use `average = _mean(price, k)[k:]` in place of `price[:-k]` | -5.6%, 560 trades |

To see the effect of an edit without writing any file:

```bash
uv run python -c "
from showwork.rules import load_rules
from showwork.study import replay_period, total_return
result = replay_period(load_rules(), 'development').result
print(f'{total_return(result):+.1%}', len(result.trades), 'trades')"
```

## What will complain, and why

The rules, the data and the engine are frozen by [freeze.json](../freeze.json). After an edit:

- `uv run afterwards ...` stops with "Files changed since the freeze". That is the freeze working. Use the command above.
- `uv run showwork verify` lists every decision, trade and balance that no longer matches the page.
- The second set of books ([audit.py](../src/showwork/audit.py)) rebuilds the balance from the trades in every replay. If an edit loses a cent, it stops.
- `git restore src rules.toml` puts everything back.

## Where things are

One day flows through five functions:

1. [`load_market`](../src/showwork/data.py): what was public at each daily price.
2. [`cast_votes`](../src/showwork/factors.py#L80): five votes for each currency.
3. [`decide`](../src/showwork/engine.py#L231): who may open a position. [`plan_exits`](../src/showwork/engine.py#L206): who must close one.
4. [`entry_gate` and `room`](../src/showwork/risk.py#L28): may it trade, and how much still fits.
5. [`settle`](../src/showwork/engine.py#L184): fills at the next price, then profit, interest and costs.
