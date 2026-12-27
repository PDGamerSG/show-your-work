# AI log

What AI did, what it got wrong, and what was changed or rejected.

| When (IST) | Tool | What it did | What was wrong, changed or rejected |
|---|---|---|---|
| 27 Dec, evening | Claude Opus 5.6 | Compared the three problems and read public rival projects | First recommended the AI-agents problem. Changed to trading after a fuller count of rivals |
| 27 Dec, 23:25 | 5 Claude Opus and 3 GPT-6.3 Astra research agents | Wrote the reports in `docs/research/` | They disagreed. One picked US funds, one picked G10 currencies, one picked dollar-yen inside the Tokyo day. We chose G10 currencies because the data can be republished |
| 27 Dec, 23:40 | GPT-6.3 Astra | Tried its own dollar-yen idea on 2008 to 2017 and reported a loss of 1.4% | Rejected. Its own test showed four of five factors hurt |
| 27 Dec, 23:40 | GPT-6.3 Astra | Showed by simulation that a random factor can raise profit when removed-factor tests are used | Kept. This is why every factor faces fakes |
| 27 Dec, 23:45 | Claude Opus 5.6 | Wrote the design, the rules file and the predictions before any result existed | Rejected from the reports: a permanent stop after a 12% fall, copied hedge-fund limits, and calling fake tests "first" |
| 27 Dec, 23:50 to 00:05 | 3 GPT-6.3 Astra builders | Wrote the data and votes, the engine and drills, and the evidence and freeze modules | Changed in review: a balance crossing the 6% line twice would halve a position twice, one limit was hidden in the code, and the freeze lock crashed on Windows |
| 27 Dec, 23:50 | Claude Opus builder | Built the web page on made-up data | With real data it showed profits in the millions of percent, because the page expected shares and the backtest wrote dollars |
| 28 Dec, 00:05 | Claude Opus 5.6 | Wrote the report and commands. First development result: a loss of 7.4% | No setting was changed |
| 28 Dec, 00:10 | GPT-6.3 Astra reviewer | Rebuilt the whole backtest from the design alone. All trades and daily balances matched to the cent | Found two errors: Crowd's three-year window could stretch over eight years, and 754 of 27,559 "what would change it" sentences ignored the risk check |
| 28 Dec, 00:12 | GPT-6.3 Astra reviewer | Attacked the fake test | Showed that Storm's fakes were too easy and that most of its gain came from two months in 2008. The verdict "Better than luck" was withdrawn |
| 28 Dec, 00:15 to 00:25 | 5 Claude Opus research agents | Studied how firms approve strategies, review trades, keep records and show risk, and tried their ideas on our data | Rejected after testing: a decay alarm (66% false alarms), a hash-chained log (forged in 0.05 seconds), a reverse stress test and a count of "separate bets" |
| 28 Dec, 00:25 | Claude Opus research agent | Checked our own records | Found that a bug fix had changed the result from -2.2% to -7.4% and was not listed. It is now |
| 28 Dec, 00:25 to 00:40 | Claude Opus builder | Built "One bet or many?" and a price check in the loader | Our own drill had claimed a price check that the real loader never ran. The loader now runs it |
| 28 Dec, 00:25 to 00:40 | Claude Opus builder | Built the made-up schools example | It chose the useless programme that happens to look good, so the page says it was chosen. Its first version said the test can "rule out luck", which claims too much |
| 28 Dec, 00:25 to 00:50 | Claude Opus builder | Built "Where did the money go?" and tested each safety rule by switching it off | An earlier research agent had said the stop hurt. With a proper range the answer is "can't tell" |
| 28 Dec, 00:25 to 00:55 | Claude Opus builder | Wrote `showwork verify`, the check of every printed reason, the trade stories and the pause audit | The check of the reasons found errors in our own wording. 26,183 of 27,648 Value readings printed a log gap as a percent, up to 7.5 points wrong. 292 Crowd and 54 Storm readings were rounded onto the wrong side of their line. 24 halvings were not mentioned in the sentence. All are fixed. No vote, trade or balance changed. The rule for "the most ordinary trade" first looked only at the result and picked a one-day trade. Holding time was then added, after seeing that pick |
| 28 Dec, 00:45 | Claude Opus research agent | Checked "what would have changed it" on stormy days | 308 of 1,218 suggestions named votes that can never happen, because Storm always opposes Carry. Only possible votes are suggested now |

Two ideas come from my earlier project DealerWatch (October 2026): checking every generated sentence against its record, and showing one case from start to end. No DealerWatch code was copied.
