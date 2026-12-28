# Third round: what to add after the test

28 December 2026, after the final result was known. The rules, the data and the engine were frozen, so this round could only add checks, tools and explanations. Five reports were written, on what people build, commercial products, risk desks, learning, and testing a backtest. This page is the short version.

**Labels.** *Checked*: the page or code was opened. *Second hand*: a search summary or an abstract. All of our own numbers here were looked at after the result.

## What we found, and what we did

| Question a visitor asks | Who answers it | What our data said | What we built |
|---|---|---|---|
| Why didn't you tune it until it made money? | [TradesViz](https://www.tradesviz.com/blog/stop-loss-profit-target-trade-simulator/) picks a setting on older trades and shows it on newer ones. [QuantConnect](https://www.quantconnect.com/docs/v2/cloud-platform/backtesting/research-guide) counts your backtests. Checked | The best of 729 mixes made 15.6% in practice, then lost 14.5% | How to make the past look good |
| Did it see the future? | [freqtrade](https://www.freqtrade.io/en/stable/lookahead-analysis/) cuts the data off and runs again. Checked | At 226 dates, no earlier decision changed | Try to catch it peeking |
| Why not keep only the best factors? | Several open-source projects say they let you switch factors off. We read their descriptions, not their code | The best practice team made 20.3%, then lost 5.4% | Pick your team |
| Did the rules save you, or were you not there? | [QuantConnect](https://quantconnect.com/docs/v2/cloud-platform/backtesting/report) and [pyfolio](https://raw.githubusercontent.com/quantopian/pyfolio/master/pyfolio/interesting_periods.py) replay named crises. Checked | We held nothing in four of five crashes, because of the votes | The same crash on any other day |
| Were the limits ever reached? | The [FX Global Code](https://globalfxc.org/docs/fx_global.pdf) asks for a report when a limit is passed. Checked | The dollar limit was passed when a position closed | How close did we come to each limit? |
| Does it need perfect timing? | A [gold futures paper](https://arxiv.org/html/2511.08571v1) fills orders one and two days late. Checked | 12.4% on time, 1.8% two days late, 11.9% five days late | What if every vote was late? |
| How long would I have waited? | [CFM](https://arxiv.org/pdf/1707.01457) works out how long falls normally last. Checked | Over six years below an earlier high | How long would you have waited? |
| Does it hang on one lucky trade? | [Specification curves](https://www.gwern.net/doc/statistics/meta-analysis/2020-simonsohn.pdf) show every reasonable choice, not one. Checked | No single currency or year carries it | Does it hang on one thing? |
| Would I have done better? | [FYERS](https://fyers.in/community/blogs-gdppin8d/post/bar-replay-on-fyers-practise-trading-on-historical-charts-lnnUZHnTqSrjeFq) replays charts and shows profit only. A [classroom timing game](https://www.ngpf.org/blog/activity/investing-game-think-you-can-time-the-market) compares you with doing nothing. Checked | A coin ties or beats someone who is right 52% of the time in 60% of five-round games | Your call first |
| What if one factor had said something else? | Google's [What-If Tool](https://pair-code.github.io/what-if-tool/learn/tutorials/walkthrough/). Checked | The answer often turns on one vote | Change a vote |
| Do all five factors do anything? | We found no source for this table | Trend backed 380 of 382 trades | Who made the trades |

Two studies shaped how the games work. [Hase and Bansal](https://arxiv.org/abs/2005.01831) found that liking an explanation says little about whether it helped (checked). [Buçinca and others](https://arxiv.org/abs/2102.09692) found that people rely on a machine less blindly when they must think first (abstract). So the visitor always answers before we do, and nothing gives points.

## What winners of other hackathons built

Read on Devpost. These entries won prizes at other events. We took ideas and no code.

| Entry | Event | What we took from it |
|---|---|---|
| Volana | WildHacks | Let the visitor bend a price and watch the result: Try to lose more than we planned |
| Quote Gate | HackRU, Fall 2026 | Show the rule that decides each time |
| Leash, Deflow, Autobelay, Killswitch Capital | Several | What a system refuses is worth showing: The trades we refused |

We also read Mirage, Reading the fine print, Nabla and SEND, and took nothing directly from them.

## What we turned down

| Idea | Why |
|---|---|
| Walk-forward tuning | It fits settings after the result. Our rules are fixed |
| A noise test: change prices a little and count the winners | Almost every try made money, because every try replays the same ten years. It looks like proof and is not |
| Probabilistic Sharpe ratio | It gives about 91%, which reads as "91% likely to work" |
| Deflated Sharpe ratio, chance of overfitting | They correct for picking a winner. We never picked one |
| "Without its nine best trades the profit is gone" as a headline | True, and unfair to any system that lets winners run |
| How large the account could get | Anywhere from 0.4 to 19 billion dollars, depending on one assumption |
| "We need about 21 years to be sure" | Worked out from our own result, it only repeats that result. For a good system with a Sharpe ratio of 0.5, chosen in advance, it is about 31 years |
| A chat trader, a live account, today's signal | They need a server or a key, and today's signal is advice |
| A score out of 100, a ranking of visitors | They hide the reasons, or reward luck |
| Uploads, voice agents, live orders | They need a server, or real money |
| A Hindi version | Nobody is lined up to check about 4,000 words |

## What this round could not do

- Some sites refused automated reading, among them Bloomberg and Dumroo. Devpost opened only in a normal browser. What judges reward is mostly a guess.
- Much of this was chosen after we knew the result. That is why every new section says so, and why none of it changes the answer we promised beforehand.
