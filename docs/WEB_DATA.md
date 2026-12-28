# Data the page reads

`showwork web` writes these files to `web/public/data/`. Money is in dollars from a starting balance of 1,000,000. Shares are fractions (0.01 is 1%). Dates are `YYYY-MM-DD`. Every number comes from the same replay as the report. `period` is `development` or `final`; each period has its own folder: `web/public/data/<period>/`.

## `web/public/data/index.json`
```json
{"periods": ["development", "final"], "default": "final", "commit": "abc1234",
 "rules_sha256": "...", "data_sha256": "..."}
```

## `summary.json`
```json
{"period": "development", "start": "2005-01-03", "end": "2016-12-30", "fixings": 3073,
 "start_balance": 1000000, "end_balance": 1034000,
 "total_return": 0.034, "yearly_return": 0.003, "yearly_volatility": 0.05, "sharpe": 0.06,
 "mean_daily_low": -0.0001, "mean_daily_high": 0.0001,
 "largest_drawdown": -0.11, "drawdown_from": "2008-07-15", "drawdown_to": "2010-06-07",
 "trades": 410, "wins": 190, "win_rate": 0.463, "average_win": 5200, "average_loss": -4100,
 "costs": 41000, "financing": 12000,
 "target_monthly": 0.0033, "months": 144, "months_hit": 60,
 "reading": ["We can't tell whether it makes money.", "The target is ruled out."],
 "average_exposure": 0.29, "hold_all_exposure": 1.0, "half_size_share": 0.41, "profit_factor": 0.85,
 "worst_loss_against_plan": 2.7, "worst_trade_loss": 0.012, "planned_trade_loss": 0.005, "stress_trade_loss": 0.02,
 "cost_check": [{"multiple": 0, "total_return": 0.08}, {"multiple": 1, "total_return": 0.034}, {"multiple": 2, "total_return": -0.01}, {"multiple": 3, "total_return": -0.05}],
 "claims": [{"id": 1, "claim": "The system makes money after costs", "passed": false, "detail": "..."}]}
```

## `equity.json`
The first day, then the last day of each week.
```json
{"dates": ["2005-01-07"], "system": [1000000], "hold_all": [1000000], "carry_only": [1000000], "trend_only": [1000000], "drawdown": [0.0]}
```
`hold_all` is an equal, unskilled long position in all nine currencies. `carry_only` and `trend_only` use one factor with one vote enough to trade.

## `envelope.json`
What the final test can say, worked out from the development years only. Fans are added-up returns at each week. `system` is the real path at the same weeks, and `null` for the development period.
```json
{"fans": {"years": [0.02], "no_skill": {"low": [-0.01], "high": [0.01]}, "on_target": {"low": [-0.01], "high": [0.01]}},
 "misreadings": [{"world": "no skill", "made_money": 0.02, "cannot_tell": 0.95, "target_ruled_out": 1.0}],
 "system": null}
```

## `months.json`
```json
[{"month": "2005-01", "return": 0.004, "hit": true}]
```

## `factors.json`
```json
[{"factor": "trend", "name": "Trend", "question": "Has it been rising?", "reason": "...",
  "removal_lift": 0.004, "removal_low": -0.006, "removal_high": 0.015, "removal_p_holm": 0.61,
  "fair_share": 0.003, "alone": 0.001,
  "fakes_beaten": 871, "fakes": 999, "p_raw": 0.129, "p_holm": 0.52,
  "fake_median": 0.001, "fake_p95": 0.008,
  "best_year": 2008, "best_year_share": 0.75, "votes_cast": 0.98, "verdict": "Can't tell", "next_step": "Watch"}]
```
Lifts are yearly returns. `best_year_share` is the part of the gain that came from that one year, or `null` when there was no gain. `verdict` is `Better than luck`, `Can't tell` or `No better than luck`.

## `lineup.json`
Six cumulative-profit curves per factor, as shares of the starting balance: the gain from adding that factor to the other four. One is real, five are fakes chosen by a fixed seed. Order is mixed by the same seed.
```json
[{"factor": "trend", "dates": ["2005-01-07"], "curves": [[0.0], [0.0], [0.0], [0.0], [0.0], [0.0]],
  "real_index": 3, "all_fakes": [0.0012, -0.0004]}]
```
`all_fakes` holds the 999 fake lifts for the histogram.

## `dollar.json`
How much of the book is one bet on the dollar, measured with a basket of all nine currencies in equal parts. Uses the positions the account held after each fixing's fills. `share` to `random_as_high` are `null` when nothing was held.
```json
{"share": 0.82, "low": 0.78, "high": 0.84,
 "random_share": 0.62, "random_low": 0.54, "random_high": 0.72, "random_tries": 999, "random_as_high": 0,
 "by_count": [{"positions": 1, "days": 446, "share": 0.55}],
 "days_held": 0.88, "all_jump_loss": 0.112, "all_jump_date": "2012-08-28"}
```
- `share` is the part of the daily price swings (variance) that goes away when the dollar bet is taken out. `low` and `high` are its 95% range.
- `random_share` is the middle result when a coin picks buy or sell for each trade, at the same sizes and dates. `random_low` and `random_high` hold 95% of the tries. `random_as_high` counts tries at or above `share`.
- `by_count` is the middle forecast share on days with that many open positions, from past prices only.
- `days_held` is the share of days with at least one position. `all_jump_loss` is the largest loss, as a share of the balance, if every open position had met its own stress jump at the same fixing.

## `days.json`
A small index: `{"dates": ["2008-10-08"], "featured": [{"date": "2015-01-15", "currency": "CHF", "title": "The day the Swiss franc jumped", "note": "..."}]}`

## `days/<year>.json`
```json
{"2008-10-08": {"equity": 1010000, "size_factor": 1.0, "currencies": [
  {"currency": "JPY", "votes": [1, -1, 0, 1, 0],
   "readings": ["Up over 2 of 3 periods", "Pays 1.00% less than the dollar", "2.10% below its five-year average after inflation", "Moves are 2.40 times normal", "Four reports ago, the net position ranked at 44.2%"],
   "net_votes": 1, "action": "STAY OUT", "order": "none", "gate": "OK", "size_limit": "",
   "weight": 0.0, "planned_loss": 0.0, "stress_loss": 0.0,
   "sentence": "STAY OUT of the yen. ...", "flip": "One more buy vote would have made this a BUY.",
   "next_20": 0.031}]}}
```
`next_20` is the currency's move over the following 20 fixings, shown only after a click. It is `null` near the end.

## `trades.json`
```json
[{"currency": "JPY", "side": "BUY", "opened": "2008-09-15", "closed": "2009-01-12", "net_pnl": 4200, "return_on_equity": 0.0042, "planned_loss": 0.005, "days": 119, "exit_reason": "votes"}]
```

## `entries.json`

Run `uv run afterwards entries` to write both periods. The page reads the selected period only when someone downloads trades.

- `label` records that we looked at these entries after the result.
- `by_trade` maps the opening date and currency from `trades.json` (`YYYY-MM-DD-CAD`, for example) to the decision.
- `decided` is the previous trading date. The order filled at the next daily price.
- `votes` lists Trend, Carry, Value, Storm and Crowd in order. Buy is 1, sell is -1 and no view is 0.
- `net_votes` is their sum. `sentence` is the full decision and reason from that day's record.

## `money.json`
Where the money went, and whether the safety rules helped. All of it was added after the development result was known. `src/showwork/review.py` writes the sentences too, so the page and the report always say the same thing.
```json
{"label": "Looked at after the development result, not promised in advance.",
 "answer": "The trades lost $10,232 before charges. ...",
 "bridge": {"price": -46650.26, "interest": 36417.93, "costs": -46042.20, "markup": -16683.12, "net": -72957.65},
 "factors": {"answer": "...",
             "rows": [{"factor": "trend", "name": "Trend", "price": 26031.30, "interest": 1322.44, "costs": -40826.35, "markup": -5456.38, "net": -18929.00}],
             "total": {"price": -40289.94, "interest": 47221.72, "costs": -59035.23, "markup": -22832.93, "net": -74936.38}},
 "system": {"label": "...", "answer": "...", "beaten": 476, "fakes": 999, "real_net": -74936.38, "middle_fake": -68715.81},
 "rules": {"answer": "No rule clearly helped or hurt.",
           "rows": [{"rule": "stop", "name": "The stop", "what_it_does": "...", "what_it_did": "Closed 35 trades.", "times_used": 35,
                     "return_with": -0.073, "return_without": -0.049, "effect_low": -0.082, "effect_high": 0.034, "word": "can't tell"}]},
 "storms": {"answer": "...", "total": 92691.53, "between": 3806.73,
            "episodes": [{"from": "2008-09-22", "to": "2008-11-27", "days": 49, "gain": 75928.74}]}}
```
- **Signs.** Money that came in is above zero and money paid out is below zero, so `price + interest + costs + markup = net` to the cent. `interest` is before the financing markup.
- **Factors.** Fair shares of each line. They come from replays without the account limits, so the rows add up to `total`, not to `bridge`.
- **System.** All five votes are moved together, by the same shifts as the factor fakes, without the account limits. `beaten` counts fakes with a lower net result.
- **Rules.** `stop`, `drawdown` (the 6% halving and the 12% pause) and `daily_monthly`. Each is switched off alone in a full replay. The 20% stop for good stays on. `effect_low` and `effect_high` are the 95% range, by block bootstrap, for `return_with - return_without`. `word` is `never used` if `times_used` is 0, `helped` if `effect_low` is above 0, `hurt` if `effect_high` is below 0, and `can't tell` otherwise.
- **Storms.** One entry for each unbroken run of days on which Storm voted. `gain` is the result with Storm minus the result without it, in dollars, without the account limits. It is counted from the fixing after the first stormy day to two fixings after the last, because a vote fills one fixing later and earns one after that. The gains and `between` add up to `total`. The list is empty when there were no storms.

## `backers.json`
Who made the trades. Written by `afterwards backers`, after the final test.
```json
{"label": "Looked at after the final result. It changed no rule, trade or verdict.",
 "trades": 382, "enter_votes": 2,
 "rows": [{"factor": "trend", "had_view": 382, "backed": 380, "needed": 360, "against": 2, "with_one_other": 309}]}
```
Each number counts opened trades, by the votes on the day the trade was decided.
- `had_view`: the factor voted either way, so `had_view = backed + against`.
- `backed`: it voted for the side that was traded. `against`: it voted for the other side.
- `needed`: it backed the trade, and without its vote that day's lead would have been below `enter_votes`. This looks at one day and does not replay the account. Several factors can be needed for one trade.
- `with_one_other`: it backed the trade with exactly one other factor.

## `leaving_out.json`
What is left without one currency, one year or a few trades. Written by `afterwards leaving_out`, after the final test.
```json
{"label": "Looked at after the final result. It changed no rule, trade or verdict.",
 "whole": {"total_return": 0.12441, "trades": 382, "yearly": 0.01195, "low": -0.00352, "high": 0.02776},
 "currencies": [{"currency": "EUR", "total_return": 0.09998, "trades": 327}],
 "years": [{"year": 2017, "yearly": 0.00916, "low": -0.00733, "high": 0.02538}],
 "trades": {"count": 382, "net": 124407.91, "make_up_profit": 9, "left_out": 10,
            "without_best": -13968.19, "without_worst": 184704.9, "without_both": 46328.81}}
```
- `whole` is the published result, with nothing left out. `yearly` is a yearly average, and `low` and `high` are its 95% range, by block bootstrap.
- `currencies` holds nine full replays, each with one currency's votes set to zero. Its prices still count in the storm reading.
- `years` cuts one calendar year out of the daily returns. Nothing is traded again.
- `trades` adds up the trades that were made, in dollars, and trades nothing again. `make_up_profit` is how many of the best trades reach the whole profit, or `null` when there was none. `left_out` is how many of the best and of the worst are taken away.

## `waiting.json`
How long a visitor would have waited to be ahead. Written by `afterwards waiting`, after the final test, from exact daily balances.
```json
{"label": "Looked at after the final result. It changed no rule, trade or verdict.",
 "end": "2026-12-24", "end_balance": 1124407.91,
 "start_days": 2554, "never": 7, "middle_days": 1294, "days_below_high": 0.973,
 "longest_below_high": {"from": "2020-09-01", "to": "2026-11-18", "days": 2269, "recovered": true},
 "starts": [{"date": "2017-01-02", "balance": 1000000.0, "ahead": "2017-06-05", "days": 154,
             "deepest": -0.00537, "deepest_date": "2017-05-11"}]}
```
- "Ahead" means ahead for good: above the balance of the start day, and never back to it before the test ended. Balances are above cash.
- `start_days` counts every day except the last. `never` counts those that were not ahead when the test ended. `middle_days` is the middle wait in calendar days, with "never" as the longest. It is `null` when the middle one is "never".
- `days_below_high` is the share of days below an earlier high. `longest_below_high` runs from a high to the day it was reached again, or to the end if `recovered` is false. It is `null` if there was no fall.
- `starts` holds the first trading day of each month. `ahead` and `days` are `null` for "never". `deepest` is the largest fall below the start on the way, up to `ahead` or the end.

## `stories.json`
Up to three trades, told from start to finish. The rules below pick them, never a person. A trade is told once, so a period with few trades can have fewer stories, and a period without trades has `[]`.

1. **The largest loss against its plan:** the lowest `net_pnl / planned_loss` among losing trades.
2. **The largest gain:** the highest `net_pnl` in dollars, if any trade gained.
3. **The most ordinary trade:** find the middle holding time of all trades, in trading days. Among the trades held exactly that long, sort by `net_pnl / planned_loss` and take the middle one. With an even count, "middle" means the lower of the two.

```json
[{"picked": "The largest loss against its plan",
  "why_picked": "It lost 2.68 times the planned loss, the most of all 568 trades.",
  "id": "2016-06-20-GBP", "title": "We bought the British pound and lost $6,382",
  "currency": "GBP", "side": "BUY",
  "decided": "2016-06-20", "opened": "2016-06-21", "closed": "2016-06-27",
  "votes": [1, 0, 1, 0, 0], "readings": ["Up over 2 of 3 periods", "..."],
  "steps": [{"title": "Why we bought", "text": "..."}],
  "bill": [{"name": "Price change", "amount": -6356.02}, {"name": "Interest gap between the two currencies", "amount": 1.2},
           {"name": "Daily charge for keeping it open", "amount": -4.79}, {"name": "Charge on 2 orders", "amount": -22.85}],
  "net_pnl": -6382.46, "planned_loss": 2381.71,
  "lesson": "A stop line tells us when to get out. It does not promise the price.",
  "per": 1, "entry": 1.474041, "stop": 1.415834, "exit": 1.318705,
  "dates": ["2016-05-23"], "prices": [1.448162]}]
```
There are always seven steps: why, the plan and what could go wrong, the order, while we held it, why we closed it, the bill, plan and result. The four `bill` lines add up to `net_pnl` to the cent. Each line is rounded by itself, and the price line takes any cent left over. Prices are dollars for `per` units: 100 for the yen, 1 for the others. The line starts 20 fixings before the decision and ends at the exit. A day without a price is `null`. Money in the story is what one trade made or lost, not a share.

The `lesson` is the first of these that is true for the trade:

| If the trade | The lesson is about |
|---|---|
| Was still open when the test ended | An unfinished result |
| Was closed by a limit on the whole account | One trade is never alone |
| Ended level, to the nearest dollar | Charges took what it had made |
| Gained although the price went the wrong way | Interest paid for it |
| Gained although it was closed at the stop | Luck |
| Gained more than its planned loss | Patience |
| Gained less than that | One small gain proves nothing |
| Lost more than planned, at the stop | A stop line does not promise a price |
| Lost more than planned, without the stop | A planned loss is an aim |
| Lost, but was ahead before charges | Being right was not enough |
| Lost no more than planned, at the stop | The stop line did its job |
| Lost no more than planned, on the votes | Losing trades are normal |

## `tuning.json` (shared by both periods, in `web/public/data/`)
Every mix of six settings, replayed in both periods. `uv run afterwards tuning` writes it. All of it was looked at after the final result.
```json
{"label": "Looked at after the final result. It changed no rule, trade or verdict.",
 "knobs": [{"setting": "decision.enter_votes", "values": [1, 2, 3]}],
 "ours": 364,
 "development": {"years": [2005, 2016], "returns": [-0.07296], "trades": [568], "falls": [-0.11149]},
 "final": {"years": [2017, 2026], "returns": [0.12441], "trades": [382], "falls": [-0.0569]},
 "outcome": {"mixes": 729, "best_practice": 0.15639, "its_final": -0.14513, "its_place": 696, "top_ten_lost": 10, "link": 0.086},
 "other_sets": [{"name": "The stop, the planned loss and the largest position", "mixes": 36, "best_practice": 0.04515, "its_final": 0.08522, "its_place": 14, "top_ten_lost": 0, "link": -0.47}]}
```
- There are six `knobs` with three values each. Ours is the middle value. The lists hold one number for each of the 729 mixes, counted like a number with the last knob fastest. `ours` is the position of our own mix.
- `outcome` follows the mix with the best practice return. `its_place` is its rank in the final test, where 1 is the best. `top_ten_lost` counts how many of the ten best in practice lost money in the final test. `link` is Spearman's rank correlation between the two periods.
- `other_sets` holds the same outcome for the two other sets of settings we tried.

## `drills.json` (shared by both periods, in `web/public/data/`)
```json
[{"id": "knight", "title": "The same order sent twice", "story": "Knight Capital, 2012: ...",
  "injected": "...", "without_control": "...", "with_control": "...", "caught_by": "...", "passed": true}]
```

## `classroom.json` (shared by both periods, in `web/public/data/`)
All of it is made up. `showwork classroom` writes only this file. `showwork web` and `showwork backtest` write it too.
```json
{"pupils_per_class": 25,
 "examples": [
  {"name": "Reading club", "effect": 0,
   "classes": [{"name": "Hill 1", "growth": 6.32, "joined": true}],
   "verdict": "Can't tell", "gap": 2.46, "fakes_beaten": 897, "p": 0.103, "fakes": [0.41, -1.2]},
  {"name": "New timetable", "effect": 0, "classes": [], "verdict": null, "reason": "Every class joined, so ..."}],
 "trap": {"worlds": 2000,
  "by_class": {"rate": 0.054, "low": 0.044, "high": 0.064},
  "by_pupil": {"rate": 0.183, "low": 0.166, "high": 0.2}}}
```
Growth, `effect` and gaps are test points. `effect` is what we added to every pupil who joined, so it is the true answer. `fakes` holds the 999 fake gaps, each made by moving the "joined" label between whole classes. A refused example has a `null` verdict and a `reason`, and leaves out `gap`, `fakes_beaten`, `p` and `fakes`.

`trap` counts how many of `worlds` useless programmes each shuffle calls "Better than luck", using 199 fakes each. `low` and `high` are a 95% range. The seed of the first example was chosen because its useless programme looks good.

## `calls.json`

We looked at these days after the result. Run `uv run afterwards calls` to write both periods.
Each file holds a small pool for Your call first. The page can play without loading every year.

- `label` says when we made the file. `seed` fixes the draw. `ahead` counts trading days.
- `trades` counts all openings with a known move and no position already open in that currency.
- `hits` counts rises after BUY and falls after SELL among those openings. An unchanged price adds no hit.
- `refused` holds every refusal. `opened` and `stayed` each sample twice that many rows, where available.
- Each row copies `date`, `currency`, five `readings`, `action`, `gate` and `next_20` from the daily records.
- All three groups exclude unknown moves and positions already open. Yesterday's orders fill before today's vote.
- A fixed seed draws by group without using the move. The next five use the next seed.

The price move measures direction. Trade profit also depends on when orders filled, interest and costs.

## Risk checks, looked at after the result

Run `uv run afterwards crashes limits late` to write these three files in each period's folder.
Each file has the shared `label` from `afterwards`. Shares are fractions of the balance unless stated otherwise.

### `crashes.json`

The file holds `threshold`, `franc_jump` and `events`. The first two come from the jump rule.
Each event has a `name`, a `currency`, its own `period`, `start` and `end` dates, and `moves`.
The nine entries in `moves` give each currency's change in dollar price over two fixings.
The event dates stay the same in both files.

| Event | Currency | Start | End |
|---|---|---|---|
| Bank crisis | AUD | 2008-10-22 | 2008-10-24 |
| Swiss franc | CHF | 2015-01-14 | 2015-01-16 |
| Pound vote | GBP | 2016-06-23 | 2016-06-27 |
| Covid | NOK | 2020-03-17 | 2020-03-19 |
| Yen | JPY | 2022-11-09 | 2022-11-11 |

For 2008 we picked the largest Australian dollar fall from September through December. The largest absolute move was a rise.
The other events use the largest absolute move that month, or that quarter for the yen.

Each event has matching `on` and `off` records. Only `off` removes the jump rule when replaying both periods.

- `held` gives positions at the start. `actual` is the balance change through the end, including trades, costs and interest.
- `days` counts all fixings in the file's period except the event start. Empty days count too.
- Each comparison holds that day's positions fixed. Multiply each signed share by its currency's move, then add.
- `middle` is the median change. `worst` is the smallest change, using positions from `worst_date`.
- `over` is the share of comparison days losing strictly more than `threshold`.
- `held` and `worst_positions` map currency codes to signed shares. Positive means bought, negative means sold. An empty object means nothing held.

### `limits.json`

Each entry in `rows` gives a `name`, `limit`, highest value (`peak`), first `date` reached and `used` (`peak / limit`).
The `note` explains a crossing and is empty otherwise.

- The first three rows measure orders when placed. They cover size and the assumed losses at the stop and in a jump.
- All positions and net dollars use values after orders fill. Add absolute sizes for all positions. For net dollars, add signed sizes first, then take the absolute value.
- Daily losses use the previous balance. Monthly losses use the last balance before the month began, checked at every fixing.
- Half size and a pause use the working peak. The permanent stop uses the highest balance ever reached.

### `late.json`

Each entry in `steps` gives the inclusive range of delays (`first` and `last`, in fixings) and `total`.
Delays from zero through ten have separate rows. The remaining averages cover delays of 11 to 20 and 21 to 40 fixings.
Only votes move, including earlier votes from before the period. Votes never wrap around. Prices, sizes and stops still use the current fixing.
At zero delay every balance must match the original replay. The total matches `summary.json` exactly.

## `rules_off.json`

Written by `uv run afterwards rules_off`, after the final result. It switches off one risk rule at a time, keeps every other rule, and trades the same votes again.
```json
{"label": "Looked at after the final result. ...",
 "ours": {"total_return": 0.124408, "largest_fall": -0.056903, "worst_trade": -0.007461, "trades": 382},
 "rows": [{"rule": "stop", "acted": 10, "same": false, "total_return": 0.130892,
           "largest_fall": -0.048617, "worst_trade": -0.009804, "trades": 379}]}
```
- `acted` counts the times the rule decided in our own system. For `planned`, `jump` and `position` it is the orders whose size that rule set. For `exposure` it is the orders that were cut or refused. For `pause` and `retire` it is days.
- `same` is true if every daily balance stayed the same. The command stops if a rule never acted and a balance still changed.
- Without the `stop`, every size stays as it was. Only the exit is gone.
- `worst_trade` is a share of the balance on the day the trade was ordered.

## `noticing.json`

Written by `uv run afterwards noticing`, after the final result. It asks how large a real yearly profit must be before a test this long would notice it.
```json
{"label": "Looked at after the final result. ...", "periods": 1000, "draws": 999, "years": 10.1,
 "often": 0.8, "needed": 0.023, "target": {"edge": 0.0396, "noticed": 0.998},
 "rows": [{"edge": 0.01, "noticed": 0.202}]}
```
- Our daily returns lose their average, so nothing is left to find. Then the whole period is redrawn `periods` times in random blocks, and a steady yearly profit (`edge`) is added.
- `noticed` is the share of redrawn periods in which the lower end of the 95% range is above zero. Each range comes from `draws` redraws, with the block length of the published test.
- `needed` is the smallest profit noticed in a share of `often`. `target` is our monthly target times 12.
- No number here uses the profit that we made.

## `fire_drill.json`

Written by `uv run afterwards fire_drill`, after the final result. It multiplies every size and exposure limit, keeps every loss limit, and trades the same votes again.
```json
{"label": "Looked at after the final result. ...", "months": ["2017-01"],
 "sizes": [{"times": 8,
            "with": {"total_return": 0.015629, "largest_fall": -0.205312, "path": [-0.04975]},
            "without": {"total_return": 1.074792, "largest_fall": -0.401453, "path": [-0.04975]},
            "fired": [{"limit": "stop", "line": 0.2, "dates": ["2025-10-01"], "reached": [0.20531]}]}]}
```
- `times` is 1, 2, 3, 4 or 8. It multiplies `planned_loss`, `stress_loss`, `position_cap`, `gross` and `net_dollar` in `rules.toml`. At 1 every balance must match the published replay, or the command stops.
- `with` keeps the account's loss limits on. `without` switches them all off. `path` holds the deepest fall from the highest balance in each of the `months`.
- `fired` has one entry for each loss limit: `daily`, `monthly`, `half`, `pause` and `stop`. `line` is the published limit. `dates` are the days it went from quiet to active. A `daily` or `monthly` date counts even if there was no order to refuse. `half` counts only a cut from full size.
- `reached` is for `pause` and `stop` only. It is how deep the fall was once everything was closed, at the next fixing. A pause is measured from the working peak, the stop from the highest balance.

## `choosing.json`
Written by `uv run afterwards choosing`, after the final result. Dollars, before costs and financing.
```json
{"label": "Looked at after the final result. ...",
 "dollar": {"total": 202009.53, "low": 53501.46, "high": 356854.42},
 "choosing": {"total": -21698.25, "low": -109960.27, "high": 66965.14},
 "charges": 55903.37, "net": 124407.91,
 "hat": {"tries": 9999, "middle": 202536.99, "as_good": 7008}}
```
- **Dollar.** Each night's net amount against the dollar, times the average move and interest gap of all nine currencies.
- **Choosing.** What is left. The two parts minus `charges` give `net`.
- **Ranges.** The block bootstrap from the factor tests, over days. 95%.
- **Hat.** Every trade keeps its dates, side, dollars and halvings. Its currency is drawn from all nine. `as_good` counts the tries that made at least as much as ours, before charges.

## `known_factors.json`
Written by `uv run afterwards known_factors`, after the final result. How much of our result four plain currency baskets explain, and what is left. Returns are above cash.
```json
{"label": "Looked at after the final result. ...", "months": 120, "ours": 0.012139,
 "explained": 0.116279, "left": 0.011706, "low": -0.003312, "high": 0.026724, "t": 1.5278,
 "baskets": [{"name": "carry", "yearly": 0.021381, "weight": 0.0649, "t": 1.4947}],
 "daily": {"explained": 0.066009, "left": 0.011853, "low": -0.003213, "high": 0.02692, "t": 1.5421},
 "slower_momentum": {"explained": 0.063558, "left": 0.006743, "low": -0.006953, "high": 0.020439, "t": 0.965},
 "holding": {"middle": 6.0, "average": 15.08, "traded_a_year": 13.18}}
```
- **Baskets.** `dollar` holds all nine currencies in equal parts. `carry`, `momentum` and `value` hold the best three against the worst three, by policy rate, by price change over 63 fixings, and by real exchange rate against its average of 1,260 fixings. They are chosen at the first fixing of each month and filled at the next. They pay no costs. `yearly` is what the basket made.
- **Explained.** Our monthly returns are fitted with a constant and the four baskets. `explained` is R squared. `weight` is how much of each basket fits best.
- **Left.** The constant, as a yearly return. `t` divides it by its Newey-West error, with 6 months of lags. `low` and `high` are 1.96 errors either side.
- **Two other versions.** `daily` fits daily returns, with 10 days of lags. `slower_momentum` fits months again, with momentum over 252 fixings.
- **Holding.** The middle and average number of fixings from fill to close. `traded_a_year` adds up every order, in and out, as a share of the balance that day, over years of 252 fixings.

## `worse_fills.json`
Written by `uv run afterwards worse_fills`, after the final result. The whole period traded again, with every order filled `extra` hundredths of a percent worse.
```json
{"label": "Looked at after the final result. ...", "charged": 2.5, "traded": 142301463,
 "rows": [{"extra": 0, "total_return": 0.124408}, {"extra": 9, "total_return": -0.007922}],
 "gone_at": 9}
```
`charged` is the average cost already in the result. `gone_at` is the first step without a profit, or `null` if the period lost money anyway.

## `real_order.json`
Written by `uv run afterwards real_order`, after the final result. The largest euro order that was filled, by its dollar value. The page's order book sends it to made-up traders.
```json
{"label": "Looked at after the final result. ...", "filled": "2021-04-14", "side": "SELL",
 "euros": 226155.96, "price": 1.1964, "dollars": 270572.99,
 "charge_bp": 2.0, "charge": 54.11, "largest_any": 274651.24}
```
`charge` is for the opening order only. Closing the position was charged again. `largest_any` is the largest order in any currency.

## `same_money.json`

Written by `uv run afterwards same_money`, after the final result. Three choices without skill, holding as much as our system did on average.
```json
{"label": "Looked at after the final result. ...",
 "rows": [{"name": "bought", "exposure": 0.3833, "total_return": -0.080952}]}
```
- `system` is the published result. `bought` and `sold` hold all nine currencies in equal parts, at our own average exposure. `our_average` holds each currency at our own average signed position.
- Each choice trades back to the same shares of its balance at every fixing, and closes at the last one. It pays the engine's own interest, financing and trading costs.
- `exposure` is the average share of the balance invested. `our_average` holds less, because buys and sells cancel out over the years.
- The averages are known only after the period ends. Nobody could have traded these choices.

### `refused.json`

Every order that a risk rule refused. Run `uv run afterwards refused` to write both periods.
```json
{"label": "Looked at after the final result. ...", "ahead": 20,
 "no_room": 66, "cooling_off": 8, "cut_to_fit": 26,
 "runs": [{"currency": "NZD", "side": "BUY", "reason": "COOLING_OFF",
           "first": "2017-05-09", "last": "2017-05-12", "days": 4, "net_votes": 2, "next_20": 0.0402}]}
```
- `no_room`, `cooling_off` and `cut_to_fit` count orders, by the `gate` in the daily records. They match claim 3 in `reports/`. An order cut to fit was still placed, so it is in no run.
- The same wish repeats while the votes ask for it. A run is one currency, side and reason, refused at every fixing from `first` to `last`. A gap of one fixing starts a new run.
- `side` is the sign of the net votes. `days` counts fixings. `net_votes` and `next_20` are those of the first day.
- `next_20` is the price move over the next `ahead` fixings, copied from the daily records. It is `null` near the end of the period. It leaves out costs and interest.
- Runs are in date order. A refused order may have been placed later, once the rule allowed it.

## `teams.json` (shared by both periods, in `web/public/data/`)
Written by `uv run afterwards teams`, after the final result. Every mix of the five factors, with the published rules, costs and account limits.
```json
{"label": "Looked at after the final result. ...", "votes_needed": 2,
 "teams": [{"factors": ["trend", "storm", "crowd"],
            "development": {"total_return": 0.203264, "trades": 218, "largest_fall": -0.059011},
            "final": {"total_return": -0.054448, "trades": 185, "largest_fall": -0.076477}}]}
```
There are 32 teams, from nobody to all five. All five give the published result. Seven teams never trade: nobody, each factor alone, and Carry with Storm. `votes_needed` is `enter_votes` in `rules.toml`.

## `past_prices.json` (shared by both periods, in `web/public/data/`)
Written by `uv run afterwards past_prices`. The real daily prices that the test used, for the historical section of the practice exchange.
```json
{"label": "Looked at after the final result. ...", "dates": ["2005-01-03"],
 "no_decision": ["2016-12-30", "2026-12-24"], "prices": {"EUR": [1.3507]}}
```
`prices` holds US dollars for one unit, with six figures that count, one for each entry of `dates`. The test ended each period on a day in `no_decision`, so the page has no decision to link to.

## `peeking.json` (shared by both periods, in `web/public/data/`)
Written by `uv run afterwards peeking`, after the final result. It takes about a minute on eight cores. The command stops with an error, and writes nothing, if an earlier decision or balance changed.
```json
{"label": "Looked at after the final result. ...", "seed": 20261228, "currency": "EUR",
 "prices": [1.351, 1.284],
 "cuts": [{"date": "2016-01-15", "replaced": 142311,
           "decisions": 25434, "decisions_changed": 0, "balances": 2826, "balances_changed": 0,
           "later": 25200, "later_changed": 13825, "cheats_changed": [6, 15], "path": [1.068]}],
 "honest": {"development": -0.072958, "final": 0.124408},
 "cheats": [{"fixings": 1, "reach": 9, "caught": 226, "development": -0.098857, "final": 0.104624}]}
```
- **Cuts.** One at every 25th fixing. `replaced` counts the numbers in the raw files that were not yet published at the cut and were made up. Prices take small random daily steps. The other numbers are drawn at random from a wide range.
- **Published** means by our own records: a price on its day, an interest rate from the next day, consumer prices after `cpi_lag_months`, and a trader report from its `first_usable_ecb_fixing`.
- **Changed.** `decisions` and `balances` are counted up to and including the cut. A decision counts as changed if any part of it differs: votes, action, order or size. `later` counts decisions after the cut, and `later_changed` those with another action.
- **Cheats.** `fixings` is how many fixings early the cheat reads its votes. `cheats_changed` holds its changed earlier decisions, in the order of `cheats`. `reach` is the most that can change, and `caught` counts the cuts where at least one did.
- **Lines.** `prices` holds the real price of `currency` at each cut. `path` holds the made-up price at each later cut.

## `your_trade.json` (shared by both periods, in `web/public/data/`)
Written by `uv run afterwards your_trade`, after the final result. It lets a visitor try the size and exit rules on prices they make up. Nothing in it is a result.
```json
{"label": "Looked at after the final result. ...", "balance": 1000000.0, "days": 20,
 "planned_loss": 0.005, "stress_loss": 0.02, "position_cap": 0.3, "stop_moves": 5.0,
 "currencies": [{"code": "EUR", "jump": 0.08, "cost": 0.0002,
                 "moves": {"calm": 0.003589, "usual": 0.005246, "rough": 0.007414}}],
 "checks": [{"currency": "EUR", "side": 1, "move": 0.011495, "path": [0.039111], "turn": null,
             "size": 0.086994, "closed": 20, "reason": "end of test",
             "planned_loss": 5195.55, "costs": 36.15, "net": -99.22}]}
```
- **Rules.** `planned_loss`, `stress_loss`, `position_cap`, `stop_moves`, `jump` and `cost` are `[sizing]` and `[costs]` in `rules.toml`. `cost` is a share of the order's value.
- **Moves.** The engine's normal daily move for each currency on every traded day from 2005 to 2026: the 10th, 50th and 90th percentile.
- **Checks.** The page works the rules out in the browser. These 54 trades come from the real engine on made-up prices, and the page's tests must get the same answers. `path` is the price change since the decision on each later day. `turn` is the first day the votes no longer agree. Interest is set to cancel the financing charge, and the account limits are off.

## `receipt.json` (shared by both periods, in `web/public/data/`)
Written by `uv run afterwards receipt`, after the final result. It copies the one run in `final_receipt.json`, so that a browser can check the files the page serves. The command stops with an error if the receipt holds more than one run.
```json
{"label": "Looked at after the final result. ...",
 "run_url": "https://github.com/PDGamerSG/trademaster/actions/runs/52159333703",
 "started": "2026-12-27T19:24:47.707615+00:00", "finished": "2026-12-27T19:26:50.870365+00:00",
 "commit": "b6b0b7de5b4787a50b4ce8d9b977fb7de888f767", "system": "Linux",
 "bytes": 13874402, "zipped_under_mb": 1,
 "files": [{"path": "final/summary.json", "sha256": "fa67b34ca382e3c82079e3fb998d6981eed86163ca52de17facaf0d253d221ea"}],
 "not_served": ["reports/final.md"]}
```
- **Files.** `path` is relative to `web/public/data/`. `sha256` is the fingerprint in the receipt. It is copied, never worked out again from the file.
- **Not served** lists the files in the receipt that are not on the page. Their paths start at the top of the repository.
- **Commit** is the one the rules and the code were frozen at.
- **Sizes** cover the listed files together. `zipped_under_mb` is the zipped size, rounded up to a whole megabyte.
- **What it cannot prove.** We host both the files and this receipt. The log at `run_url` is GitHub's copy of the same fingerprints. A match does not show when the test ran, or that nobody saw the data earlier.

## The Lab: `web/public/data/lab/`
Written by `uv run lab`, after the final result. Both periods are in one file, and `label` says when it was made. Shares are fractions and money is in dollars. The checks in `web/src/lib/lab-*.ts` list every field that the page needs, and `tests/test_lab_*.py` compare each file with a fresh run.

| File | What it holds |
|---|---|
| `textbook.json` | `rules`: 68 rules with return, largest fall, trades, win rate, costs and `closed` (it hit the 20% loss limit), in each period. `families`: the middle rule of each. `outcome`: what choosing on practice led to. `januaries`: the best rule so far, year by year. `luck`: the reality check. `forecasts`: how well the learned rules sorted the currencies |
| `selling.json` | For each period, `ways`: our exit and 13 others, each with `against_own` (yearly difference, 95% range, corrected chance). `entry_days`: our opening days against the same days moved in time. `p_far` leaves out moves of less than about a year |
| `calendar.json` | `seasons.cells`: the average move of each currency in each month, with `p` alone and `p_all` after the correction. `turn`: the turn of the month. `news`: moves around rate changes, and `arms`: our system when it waits |
| `desk.json` | `checks`: the eleven checks in order. `real`: our own orders. `faults`: how many of each planted fault were stopped, and by which check. `orders` and `edges`: cases that the page's own rules must answer in the same way |
| `news.json` | `rules`: the playbook. `cases`: nine made-up cards with the expected answer. `diary`: rows with chained fingerprints, and `kept`, the last fingerprint somebody else holds. `everything`: the count over all mixes |
| `ready.json` | `rows`: the checks with their state (`met`, `not met`, `not started`). `years`, `band` and `rolling`: how tested years spread. `zones`: what a next year would mean. `no_skill`: how often a year without skill lands in the band |

The dashboard at `web/dashboard/` reads these, and the files above. Each view checks the shape of its own file.

| File | What it holds |
|---|---|
| `board/<period>.json` | Columns with one entry a day: positions, open gains, distance to each stop, limits in use, waiting orders. `events`: what happened, in order |
| `blotter/<period>.json` | Columns with one entry a trade: dates, prices, size, price gain, interest, costs, net, votes at the opening, reason. Daily prices to draw it |
| `shock/<period>.json` | Positions after each day's fills, balance and stops. `shocks`: the largest real moves. `history`: how often moves of each size happened since 1999 |
| `mix.json` | Weekly returns of 15 accounts, the six ways to split the money, 1,000 random splits, and the links between the accounts |
| `pack.json` | The market from the look-back years on: prices, rate changes and the readings behind the factors. `systems`: test systems with the Python engine's results, which the browser's engine must repeat |
