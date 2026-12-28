# Design

**TradeMaster** decides whether to BUY, SELL or STAY OUT of nine currencies against the US dollar, once a day. Five factors vote. A separate risk check can cut or refuse the trade. Every decision is written down with its reason.

Then it asks the question most backtests skip: **would a fake version of this factor have done just as well?** Each factor is replayed 999 times with its timing moved. A factor counts as helpful only if the real one beats its fakes.

## Why currencies

- BUY, SELL and STAY OUT all make natural sense. Nothing needs to be borrowed to sell.
- Prices, interest rates, consumer prices and trader positions all come from official sources that allow republishing, so anyone can repeat every number offline.
- Published evidence for currency factors has weakened since 2008. We chose this market for honest testing, not because we expect to beat it.

## Time order

One fixing a day, from the European Central Bank. The order below is the whole defence against looking ahead.

1. At fixing `t`, fill the orders decided at `t-1`, at price `t`, and charge costs.
2. Book the day's price gain and interest on what was held from `t-1` to `t`.
3. Read only what was published by fixing `t`. Five factors vote.
4. The risk check runs. Orders are written down for fixing `t+1`.

Reference rates are not prices anyone can trade at. This is a daily-fixing simulation.

**Impossible quotes.** The loader stops with an error if a quote moves by more than its currency's stress jump and then proves wrong: the next quote is back within a quarter of the jump, or the quote is about 1 divided by the one before (this second test needs a move of twice the jump). A large move that stays, or is only half undone, is a real shock and passes. The check never changes or skips a price, so it cannot change a trade.

## The five factors

`S` is dollars for one unit of the currency. Votes are +1 buy, -1 sell, 0 no view. A missing or stale input gives 0.

| Factor | Question in plain words | Rule |
|---|---|---|
| Trend | Has it been rising? | Sign of `S(t)/S(t-k) - 1` for k = 21, 63, 252. The majority wins. |
| Carry | Does it pay more interest than the dollar? | Interest gap above +0.50% votes buy, below -0.50% votes sell. |
| Value | Is it cheap after inflation? | Log real exchange rate minus its five-year average. Below -5% votes buy, above +5% votes sell. These are log gaps: as ordinary percentages, which the page shows, the lines are 4.88% below and 5.13% above. |
| Storm | Is the market panicking? | Average size of daily moves across all nine currencies, 20 days over 252 days. Above 1.5, vote against the carry direction. Otherwise no view. |
| Crowd | Is a crowded bet breaking up? | Speculators' net position is beyond its 90th (or below its 10th) percentile of the last three years of weekly reports, and has moved back over four weeks. Vote with the people leaving. SEK and NOK have no report, so no view. |

For Crowd, "extreme" is judged on the position four weeks ago and "leaving" on the change since then.

Storm is Carry's off switch: it always votes the opposite way, so on stormy days the two cancel. That makes four opinions and one switch, not five separate opinions. Sources for and against each factor are in `docs/FACTORS.md`.

Crowd is our own rule, on an unusual source: the US regulator's weekly trader-position report. The idea is a crowded room with one door. Being crowded is not the danger. People starting to leave is.

## Decision

- Net votes at +2 or more: BUY. At -2 or less: SELL. Otherwise STAY OUT.
- An open position closes when its net vote no longer leans its way (0 or against), or at the stop.
- A position that is still open while the net vote is +1 in its favour is held, so it does not flip in and out.
- If the vote reaches the opposite side's entry level, close and open the other way at the same fixing.

## Size and risk

Wanted size is the smallest of three, and the one that decides is recorded:

- **Planned loss:** `0.5% / stop distance`, where stop distance is 5 daily standard deviations.
- **Stress loss:** `2% / stress jump` for that currency.
- **Position cap:** 30% of equity.

The size is multiplied by the drawdown ladder (1, 0.5 or 0), then cut to fit gross exposure of 150% and net dollar exposure of 75%. If less than a quarter of the wanted size fits, the trade is refused.

Units stay fixed from entry to exit, except when the ladder halves them. The stop is checked once a day at the fixing and filled at the next one, so a jump can lose more than planned. We publish planned, stress and realised loss side by side and never call the planned loss a guarantee.

**Overall limits**

| Trigger | Response |
|---|---|
| Down 1.5% in a day | No new positions at the next fixing |
| Down 4% in a calendar month | No new positions until next month |
| 6% below the working peak | Halve each open position once, and open new ones at half size, until the balance recovers above that line |
| 12% below the working peak | Close everything, wait 20 fixings, reset the working peak, return at half size. Full size after 63 fixings or a 3% gain |
| 20% below the all-time high | Stop for good |

Exits are never blocked. The working peak starts at the all-time high and is reset only after a 12% pause.

**Target:** +0.33% a month, for reporting only. It never changes a trade.

## Money

- Profit is in dollars because prices are dollars per unit: `units x (S(t) - S(t-1))`.
- Interest: `units x S(t-1) x (rate - dollar rate) x days / 36500`, using rates known at `t-1` and calendar days, so weekends count.
- Financing markup: 0.50% a year on the size of every open position.
- Costs: 2, 3 or 5 basis points one way, doubled to the end of 2009.
- Results are returns above cash. Interest on idle cash is left out for the system and for every comparison.
- A second, separate calculation from units and prices must agree with the ledger to one cent every day.

## Evidence

1. **Removal:** replay without each factor. Easy to misread: an extra vote changes how often two votes agree, so even a random factor can raise profit. In 400 made-up markets it did so in 198 (`tools/check_evidence.py`).
2. **Fakes:** shift one factor's whole vote table in time by at least 252 fixings, wrapping around, the same shift for all currencies. The fake keeps the factor's habits and loses its timing. 999 shifts. Storm always votes against Carry, so for its fakes the stormy days move and the fake votes against Carry on its new day.
3. **One lucky year:** the share of each gain that came from its best year. A gain from one crisis is one event, however well it ranks.
4. **Fair share:** Shapley values over all 32 combinations. They add up to the full result.
5. **Uncertainty:** block bootstrap of daily returns and of each removal difference.
6. **Five chances to be lucky:** Holm's correction across the five factors.

Factor tests run without the account-level pauses (daily, monthly, drawdown), because one pause would shift every later trade. The headline result includes them.

Verdict words for a factor, from the corrected fake rank `p`:
**Better than luck** if `p <= 0.05`. **No better than luck** if the real factor is at or below the middle of its fakes. **Can't tell** otherwise.

## Where the money went

`review.py` explains a result after the fact. None of it was promised in advance, and none of it changes a trade or a verdict.

- **Money bridge:** price moves, interest before financing, trading costs and the financing markup add up to the net result. Fair shares split each line between the factors.
- **Whole system against its fakes:** all five votes move in time together, with the same 999 shifts.
- **Safety rules:** a full replay with one rule off at a time. The word comes from a 95% block bootstrap range of the difference: "helped" if it is all above zero, "hurt" if it is all below zero, "can't tell" otherwise, and "never used" if the rule never acted.
- **Storms:** Storm's gain, one run of stormy days at a time.

## Why we did not tune

`afterwards/tuning.py` replays 729 mixes of six settings, with our own values in the middle. The best in practice made +15.6%, then lost 14.5% in the final test. The order of the mixes in the two periods hardly matches (rank correlation 0.09). Ours were fixed before the final test. They came 475th in practice and 13th in the final test, which does not prove skill. We tried two other sets of settings as well, and the page shows them because this one is the most dramatic. All of it was looked at after the result, and the final years can never be used to choose settings again. `afterwards try decision.enter_votes=3` replays the practice years with one or more changes. It writes nothing and refuses to change the years.

## Locked final test

This system’s loader kept data from 2017 onward closed during development. A separate experiment used 2017, as described under [known weak points](#known-weak-points). The loader refuses those years unless a freeze file exists whose fingerprints match the rules, the data, the code, the library versions and the predictions. A final run is noted in the receipt before it reads any locked data, so a run that stops halfway still leaves a mark. It runs on GitHub's machine through `.github/workflows/final.yml`, so the log and its time are not ours to edit. We rehearsed every step first, on practice years only: 2005 to 2010 stood in for practice and 2011 to 2016 for the locked test. See `docs/PREREGISTRATION.md`.

## Code map

```text
rules.toml               every number
data/raw/                official files, unmodified, with sources in data/README.md
src/showwork/types.py    shared records
src/showwork/rules.py    loads rules.toml
src/showwork/data.py     files -> Market (only what was known at each fixing)
src/showwork/factors.py  Market -> Votes
src/showwork/risk.py     size, stop, limits, drawdown ladder
src/showwork/engine.py   Market + Votes + rules -> Result
src/showwork/audit.py    second set of books
src/showwork/concentration.py  how much of the book is one bet on the dollar
src/showwork/explain.py  Decision -> plain sentence, and what would have changed it
src/showwork/story.py    one trade in seven steps and one lesson
src/showwork/verify.py   the page's files against a fresh replay
src/showwork/evidence.py removal, fakes, fair share, bootstrap
src/showwork/envelope.py what the final result will mean, fixed in advance
src/showwork/review.py   where the money went, and whether the safety rules helped
src/showwork/freeze.py   freeze file and final-test lock
src/showwork/drills.py   famous failures, replayed on purpose
src/showwork/classroom.py the fake test on made-up school data
src/showwork/metrics.py  returns, drawdowns, months
src/showwork/study.py    one whole period, from data to evidence
src/showwork/report.py   the written report
src/showwork/export.py   the files the page reads
src/showwork/cli.py      showwork <command>
src/afterwards/          added after the final test, reads the frozen engine
src/afterwards/backing.py  who made the trades: how often each factor backed one
src/afterwards/calls.py    hidden days for "Your call first"
src/afterwards/choosing.py  the profit split in two: the dollar, and the choice of currency
src/afterwards/crashes.py  five real crashes against every other day's positions
src/afterwards/fire_drill.py  bigger bets, same loss limits: when each one fires
src/afterwards/known_factors.py  how much four plain currency baskets explain, and how long trades last
src/afterwards/late.py     every vote moved later
src/afterwards/leaving_out.py  the result without one currency, one year or a few trades
src/afterwards/limits.py   how close each limit came
src/afterwards/noticing.py  how good a system must be before a test this long notices
src/afterwards/past_prices.py  the real daily prices, for the practice exchange
src/afterwards/real_order.py  the largest euro order, for the page's order book
src/afterwards/rules_off.py  one risk rule switched off at a time
src/afterwards/same_money.py  the same amount invested, without skill
src/afterwards/waiting.py  how long each start day waited to be ahead
src/afterwards/your_trade.py  size and exit rules on made-up prices, with engine trades to check the browser
src/afterwards/refused.py  every refused order, with the same wish on following days told once
src/afterwards/receipt.py  the fingerprints of the final-test files the page serves
src/afterwards/worse_fills.py  every order filled a little worse
src/afterwards/tuning.py   729 mixes of settings in both periods
src/afterwards/whatif.py   one change, practice years only
src/afterwards/peeking.py  a made-up future, to see if the past changes
src/afterwards/teams.py    every mix of the five factors
src/orderbook/           a teaching order book with made-up orders, not used by the backtest
src/lab/                 other ideas, tested after the final test with the frozen engine
src/lab/signals.py       trades any table of net votes with our sizes, stop, costs and limits
src/lab/textbook.py      68 rules, a new winner each January, and a luck test for the best one
src/lab/families.py      the textbook rules
src/lab/learned.py       two rules that learn from earlier years each January
src/lab/selling.py       our entries with 13 other ways to sell
src/lab/calendar.py      months, the turn of the month, and central-bank rate changes
src/lab/desk.py          eleven checks on an order before it goes out, with planted faults
src/lab/news.py          what made-up news may do to a position, and a locked diary
src/lab/ready.py         the checks before any real money, and how a next year should look
src/lab/doctor.py        checks that this computer is set up
src/lab/kit.py           tests a rule that you wrote, see ADD_A_RULE.md
src/lab/board.py         the dashboard's overview: every day as it stood
src/lab/blotter.py       the dashboard's list of all trades
src/lab/shock.py         positions and past moves, for trying a price shock
src/lab/mix.py           15 accounts side by side, and six ways to split the money
src/lab/pack.py          the market for the engine that runs in the browser
web/src/App.tsx          the homepage: the result, then what the dashboard can do
web/src/dashboard/       the dashboard: a side menu, one folder for each tool, and chapters.tsx for the parts of the test
web/src/dashboard/builder/  our engine again in TypeScript, checked against the Python one
examples/rules/          four rule files to start from, one of them a cheat
web/                     the page, reads web/public/data/*.json
web/src/exchange/        the practice exchange, a part of the dashboard: simulated prices to trade, past and live prices to look at. Apart from everything above
```

Function signatures the modules agree on:

```python
data.load_market(rules, *, final=False) -> Market
factors.cast_votes(market, rules) -> Votes
engine.run(market, votes, rules, start, end, *, factors=FACTORS, account_limits=True,
           keep_decisions=False, cost_multiple=1.0) -> Result
audit.check_books(market, result, rules) -> None          # raises BooksDoNotBalance
explain.sentence(decision, readings, rules) -> str
explain.nearest_flip(decision, rules) -> str
study.replay_period(rules, period) -> Replay              # the final period needs its receipt
story.stories(replay, rules) -> list[dict]
verify.expected_files(replay, rules) -> dict              # file name -> what it should hold
verify.differences(expected, folder) -> list[str]         # one line for each thing that is wrong
evidence.study(market, votes, rules, start, end) -> Evidence
```

`engine.run` ignores the vote of any factor not listed in `factors`.

## Can you trust what the page says?

- **Was a file edited?** `showwork verify` trades the period again from the raw files. It compares every decision, trade, daily balance, month and story with the page's files, and names each value, missing row and extra row that differs. It shows that nobody changed the results by hand. It cannot show that the code is right.
- **Are the reasons true?** `tests/test_true_reasons.py` works out all five readings again from the raw files, with its own code. It then reads back every word and number in every development sentence. Planted errors must be caught.
- **Is the story true?** `tests/test_story.py` does the same for all seven steps and the lesson, for every development trade.
- **Did it peek?** `afterwards peeking` makes up every number after a cut date, trades again from the raw files and compares everything before the cut. It does this at every 25th fixing, 226 dates in all, and no earlier decision changed at any of them. A leak that rarely changes a vote could still slip past. Two planted cheats show that the test can fail. It trusts our recorded publication dates, and it cannot see revised data or what a person already knew.
- **Did the limits work?** `study.check_limits` finds every pause again from the balances alone. It stops the run if a position was opened in one. Claim 3 says which limits never acted, because a period cannot test those. `afterwards fire_drill` makes them act with bets up to 8 times ours. The largest fall was then 20.5% with the limits and 72.4% without. Bets that size are not our system.

The 20-second demo:

```bash
uv run showwork verify
perl -0pi -e 's/("2008-10-08".*?"AUD".*?"action":")STAY OUT/$1BUY/s' web/public/data/development/days/2008.json
uv run showwork verify      # 2008-10-08 AUD action: file says BUY, replay says STAY OUT
uv run showwork backtest    # writes the files again
```

Two ideas come from my earlier project DealerWatch (October 2026): checking every generated sentence against its record, and showing one case from start to end. No DealerWatch code was copied.

## Commands

```text
showwork backtest           2005 to 2016: report, factor evidence and page data
showwork explain 2008-10-08 AUD
showwork verify             replay and compare with the page's files (--period final after the final test)
showwork drills             famous failures, control off and on
showwork classroom          the same test on three made-up school programmes
showwork freeze             lock rules, data and code
showwork final              the one final test
showwork web                refresh the page's index
afterwards tuning           replay every mix of settings and write tuning.json
afterwards fire_drill same_money   write those two files for both periods
afterwards rules_off noticing   write those two files for both periods, in about half a minute
afterwards leaving_out waiting   write those two files for both periods
afterwards try decision.enter_votes=3   compare a change with our rules, practice only
lab                         write the files of the Lab chapter, or name one: lab selling
lab doctor                  check the setup, and say what to do
lab rule my_rule.py         test your own rule on the practice years
```

## Left out on purpose

| Left out | Why |
|---|---|
| Machine learning and fitted weights | Twelve years is too little data to fit weights we could defend. The Lab tried two learned rules afterwards, and both lost money in the final test |
| A chatbot or AI-written reasons | The reason must come from the same numbers that made the decision |
| Live prices, alerts, broker links in the system | This is research on past data, not advice. The [practice exchange](EXCHANGE.md) has a section with live prices, to watch only. The system never sees them |
| Intraday stops | We have one price a day and will not invent the others |
| US funds and Indian shares | Their price files may not be republished, so judges could not repeat the test |
| Payday and settlement effects | Interesting, but they need share prices we cannot publish |

## Known weak points

- The final period is unseen by our code. It is not unseen by the world: papers, and the AI tools we used, already know how these years went.
- **One earlier experiment overlaps the final period.** `PREREGISTRATION.md` says it was written before any result was computed. That is true for this system. Before the rules were written, a research agent tested another idea, dollar-yen inside the Tokyo day, on 2008 to 2017, and it lost 1.4% ([its report](research/market-choice.md)). We dropped it. It read only yen prices for 2017, and no setting came from it. Still, one year of the final period had been used in an experiment.
- The stress jump for the Swiss franc was set knowing what happened in January 2015.
- Trading costs are judgement calls anchored on published spreads. The report repeats the test at 0, 2 and 3 times cost.
- Moving a factor in time breaks its link with the other factors as well as with prices. The fake rank is strong evidence, not proof.
- The 999 fakes overlap, so they are worth far fewer separate tries. For a factor as rare as Storm, luck passes the test about 12% of the time, not 5%.
- The raw files reach December 2026 and have been in this repository from the start. The lock shows the order of events. It cannot prove that nobody looked.
- The commit history was rewritten once, early on 28 December, to remove co-author lines from messages. No file changed.
- **Interest uses central-bank policy rates, not market forward prices, and the result depends on them.** With a dollar rate 0.25 points lower, the final test makes 5.9%, not 12.4%. With one 0.25 points higher it makes 13.5%. Almost all of the change comes from Carry's votes near its 0.50% line, not from the interest earned. We looked at this after the result.
- **We found no sign that it chooses currencies well.** In the final test the dollar's direction made $202,010 before costs and financing (likely $53,501 to $356,854). Choosing between currencies lost $21,698 (likely -$109,960 to +$66,965). With every trade's currency drawn from a hat, 7,008 of 9,999 tries did at least as well. That does not prove we can time the dollar: in practice the same part made $7,177. Looked at after the result.
- **Worse fills would end the profit.** Nobody can count on the central bank's rate. If every order in the final test had been filled 9 hundredths of a percent worse, the profit would be gone.
- **The positions are mostly one bet: the dollar.** In the development years it explains 82% of the daily swings in price profit. With buy or sell picked by a coin it would be about 62%, because every trade has the dollar on one side. More open positions raise the share. The basket we measure with includes the currencies we hold, so part of the share is built in. No rule limits this bet, and adding one would change trades.
- **The trades are mostly Trend plus one other vote.** Trend backed 380 of the 382 trades in the final test and 549 of the 568 in practice. In 309 and 429 of them, only Trend and one other factor voted for the trade. We counted this after the final result.
- "2% in a jump" covers one fixing. A stop seen at one fixing is filled at the next, so a fall over two fixings can cost more. The pound fell 11.3% from 23 to 27 June 2016, against our 8% jump. A full-size position would have lost 2.8%. Our worst trade lost 0.74% in practice and 0.75% in the final test.
- The 2% is for each trade, not for the whole account. If every open position had met its own jump at once, the loss would have reached 11.2% in practice and 14.1% in the final test.
- **Exposure limits, looked at after the result.** The limits apply when opening positions. Exits are always allowed. Net dollar exposure peaked at 78.0% in practice and 94.1% in the final test. Both exceeded 75% without breaking an order rule.
  On 21 September 2026, the account closed an Australian dollar position that offset five others. Net dollar exposure rose from 73.6% to 94.1%. Keeping the position at that day's prices would have left exposure at 73.9%. Exposure stayed above 75% for nine fixings. The same thing happened on 7 February 2019, from 72.0% to 89.4%, for ten fixings. The [report](../reports/final.md) mentions price changes but misses this exit. [The later check](../web/public/data/final/limits.json) groups 77 trading days into 19 stretches over the cap. It compares the absolute net weight at the previous close, the planned net weight using those prices, and the exposure after the next fill. These are the only two stretches that began with a plan already above 75%.
  All positions together reached 150.3% on 29 October 2026. They had fitted the 150% limit at the previous fixing's prices.
- **Four trades had not finished.** They were open on the last day of the final test and were closed at the last price, for a gain of $53,698. That is 43% of the net profit. The other 378 trades made $70,710. Another end date would give another total. We counted this after the result.
- The quote check only stops what cannot be real. A wrong quote smaller than the stress jump, or one that stays wrong by the same amount, still gets through.
