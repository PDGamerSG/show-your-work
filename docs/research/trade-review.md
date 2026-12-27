# Where did the money go? How firms review results, and what our own data says

All dollar figures are from the development period, 2005-01-03 to 2016-12-30. Nothing after 2016-12-30 was computed or viewed.
Labels: VERIFIED = I opened the source. SECONDARY = seen only through a search result or a summary. INFERENCE = my reasoning. COMPUTED = I ran it.
Scripts: a temporary folder (base.py, p1.py to p8.py, ticket.py). They only read the repository.

**Read this first.** Every comparison in this file was made after seeing the development result. None was in the preregistration. On the page they must be labelled "looked at afterwards". They explain the loss. They do not justify a rule change.

## 1. The loss, line by line (COMPUTED)

| Line | Amount |
|---|---|
| Price moves | -$43,001 |
| Interest earned, before financing | +$37,031 |
| **What the trades earned before any charge** | **-$5,970** |
| Trading costs | -$50,244 |
| Financing markup | -$17,470 |
| **Total** | **-$73,683 (-7.4%)** |

- Charges are 92% of the loss. Trading costs alone are 68%.
- About $132.7m was traded. The trades earned -0.45 bp of that before charges. Trading cost 3.79 bp. One bp is one cent per $100.
- **There is no break-even cost.** The usual formula is profit before trading costs divided by value traded. Ours is negative: -$23,440 / $132.7m = -1.8 bp. No positive cost is low enough on these trades.
- The report's "0 times cost: +1.6%" seems to contradict that. It is a different set of trades. Without costs the balance stays higher, so the 6% drawdown rule halves positions less often. This is path dependence, not proof of skill.

### By factor and source (new table, and the best one)
The existing fair-share method was run on each ledger line separately. It uses the 32 factor combinations, without the account limits. Every column adds up exactly to that replay (-$64,253). It does not add up to the headline -$73,683, because the headline includes the account limits.

| Factor | Price | Interest | Financing | Trading costs | Net |
|---|---|---|---|---|---|
| Trend | +27,733 | +1,380 | -5,576 | **-41,098** | -17,562 |
| Carry | **-114,410** | **+57,937** | -6,414 | -6,883 | -69,770 |
| Value | +3,620 | -9,566 | -5,945 | -6,230 | -18,121 |
| Storm | **+68,178** | -3,016 | -1,070 | -2,315 | +61,777 |
| Crowd | -12,676 | +241 | -4,033 | -4,110 | -20,578 |
| Total | -27,555 | +46,977 | -23,039 | -60,636 | -64,253 |

Three plain stories: Trend was right about prices and its trading ate the gain. Carry collected $58k of interest and lost $114k on price. Storm made money on price.

### By currency (net): is it signal or noise?
CAD -$37,957 (69 trades), NOK -25,909 (84), AUD -17,596 (51), GBP -15,190 (64), SEK -5,183 (78), CHF -3,136 (66), EUR -1,825 (58), JPY +4,757 (87), NZD +28,355 (20).
Shuffling the currency labels gives a spread this wide 16% of the time. **Do not tell a story about currencies.** SEK made +$2,778 on price, then paid $11,579 in costs.

### By year
The existing table is right. Both the price and the interest columns sum to the ledger. The peak was 15 November 2005. The balance never got back there in the remaining 11.1 years.

### By exit reason (net)
Votes: 541 trades, +$49,283. Stops: 35 trades, -$127,526. End of test: 1 trade, +$4,559.
**This table misleads.** A stopped trade is a losing trade by definition. It does not say that stops cost $127k. See section 2.

### By holding length (net)
Closed within 20 fixings: 460 trades, -$292,140. Longer: 117 trades, +$218,457.
**This is hindsight.** Winners last because they are winning. Test: take the 117 trades still open after 20 fixings. They had already made $205,547 by then. After that point they made +$12,910, plus or minus about $40,000. Also, 51 of 60 replays with votes on wrong dates show the same pattern. Drop it, or show it only as a trap.

### By vote strength (net)
Two votes: 521 trades, -$42,640. Three: 55 trades, -$29,044. Four: 1 trade, -$2,000. Stronger agreement did not do better. With 55 trades the shuffle test gives 0.08, so this is a weak observation.

### By direction
Bought: 359 trades, -$69,232. Sold: 218 trades, -$4,451. Shuffle test 0.49, so no finding.

### Churn
147 of 577 trades (25%) closed at the very next fixing. They paid 26% of all trading costs. The median trade lasted 4 fixings, the average 14.6. Value traded was about 11 times the balance per year.

## 2. The three facts that teach most

1. **The trades broke even, then the charges took $67,714.** Before charges: -$5,970 on $132.7m traded.
2. **The same system with its votes on the wrong dates did just as well.** I moved the entire vote table in time, 999 times. The real system beat 522 of 999. The middle fake lost $70,378. The real one lost $64,253 (both without account limits). 28% of the fakes made money. A win rate of 38% looks like the culprit, but it is not: the middle fake won 46% of the time and lost more.
3. **The one factor that passed got most of its gain from one storm.** Removing Storm costs $106,103. $68,261 of that (64%) fell in September and October 2008. The storm vote was on for 182 of 3,073 fixings, in 21 episodes. Only 15 trades had Storm on their side at entry; 7 opened between 23 and 26 September 2008. "Better than luck" is still the correct result of the test we promised. It is evidence from few independent events.

Reserve fact: Carry's "+$58k interest, -$114k price".

## 3. Did stops, sizes and exits help? (COMPUTED)

A fair comparison replays the whole system with one rule off, using only what was known on the day. It gives a range, and it also replays wrong-date votes to see what the rule does when there is no skill.

| Rule | Fair comparison | Result | Verdict |
|---|---|---|---|
| Stop, account limits on | Same sizes, no stop | -7.4% with, -1.5% without. -0.51% a year, range -1.03 to -0.04 | Hurt in this sample |
| Stop, limits off | Same | -6.4% with, -3.0% without. -0.30% a year, range -0.74 to +0.14. Ranks at 16% among 300 wrong-date replays | Can't tell |
| Stop, trade by trade | Hold each of the 35 to its vote exit | +$28,151 more, standard error about $21,900; 22 of 35 better held | Can't tell |
| Size by volatility | Constant size, scaled to equal swing | -0.78% a year, range -1.49 to -0.12. Ranks at 4% among 300 wrong-date replays | Probably hurt. One of several looks, so weak |
| Halving at 6% down | Same system, halving off | -7.4% with, -12.5% without | Helped here, but only by avoiding the 12% pause. With that pause also off, halving cost 0.9 points |
| Daily and monthly loss limits | Same system, off | Exactly 0 difference | Never used |
| Exit when votes stop agreeing | Hold until the votes lean against us (`exit_votes = -1`) | -0.53% a year, range -1.62 to +0.55 | Can't tell |
| Price after a vote exit | Next 1, 5, 10 and 20 fixings, our direction | +0.1, +4.5, +5.9, -17.8 bp; all inside 1.5 standard errors | No sign of leaving early or late |

The stop did lower yearly swing (3.21% to 2.83%, limits on). It did not lower the largest fall (10.0% without, 10.8% with).

**The rules interact, so one-at-a-time effects do not add up.** Fair shares over stop, halving, pause and daily/monthly limits: -5.8, +2.1, -0.7 and 0.0 points of total return. They sum from -2.97% (no rules) to -7.37% (all).

**Fair:** full replay with one rule off; price after exit measured the same way for every exit; wrong-date replays of the rule; fill price against decision price.
**Hindsight:** best possible exit; "what if the stop were 4 or 6 sigma"; holding length; loss totals by exit reason; choosing the best currency.

### Implementation shortfall, in our setting
Shortfall = paper result at decision prices with no charges, minus the real result. We decide at one fixing and fill at the next, so the wait is measurable. **Waiting gained $36,471** ($31,216 at entry, $5,255 at exit; standard error about $16,500 each; the 26 halvings are left out). Prices drifted our way before the fill. That is inside about two standard errors, so call it "no clear cost of waiting". Do not call it skill. Real shortfall against paper is $67,714 of charges minus $36,471, or about $31,200.
Refused orders: 43 for lack of room and 11 while cooling off. These repeat day after day for the same idea (about 14 distinct cases), so a dollar total would double count.

### Excursions
In units of planned loss (R): the median winner was up 0.34R at its best. The median loser was down 0.29R at its worst. 190 trades were never ahead at any fixing. 32 of 353 losers had once been more than 0.5R ahead. Winners kept 66% of their best point. Only 35 trades ever reached the stop, so the 5-sigma stop is far away. With one price a day, true highs and lows are unknown. This is a detail for the ticket, not a headline chart.

## 4. What the industry actually does

### Cost analysis
- **Decision price is the anchor.** Shortfall = paper portfolio minus real portfolio. It splits into execution cost on what was filled and opportunity cost on what was not. VERIFIED: [Hendershott, Jones, Menkveld, eq. 4-6](https://faculty.haas.berkeley.edu/hender/chapter_ELOv5.pdf); [arXiv 1206.5324, section 5.2](https://arxiv.org/pdf/1206.5324), which also describes an expanded version with delay cost. I did not open Perold (1988) itself.
- **MathWorks / Kissell**: fixed, delay, execution and opportunity cost. VERIFIED: [definitions](https://www.mathworks.com/help/datafeed/post-trade-analysis-metrics-definitions.html).
- **Bloomberg BTCA**: splits cost into impact, timing, spread and opportunity; 250+ benchmarks; peers from 800+ firms; users set thresholds that flag outliers for review. VERIFIED: [product page](https://professional.bloomberg.com/products/trading/trade-analytics/btca/). The useful idea is the exception list.
- **BestX (currencies)**: shortfall in bp against the mid at each step of the order's life, and actual spread against expected. VERIFIED: [glossary](https://www.bestx.co.uk/glossary). A red light above the 90% band of expected cost: SECONDARY, from a search extract of the same glossary.
- **Abel Noser**: percentile rank against a peer universe, heat map of expensive areas, drill-down to one stock's trades drawn on its price chart. VERIFIED: [sample deck, pages 5-10](https://papers.memberclicks.net/assets/docs/PPT-Leverich.pdf).
- **Global FX Committee template**: pair, direction, amount, start and end time, rate with and without fee, mid at arrival, then every fill. It is outside the Code itself. VERIFIED: [template](https://www.globalfxc.org/docs/doc3_tca_data_template_instructions.pdf). The Code asks for mark-up to be disclosed (Principle 14) and for times to be recorded both when an order is accepted and when it is executed. VERIFIED: [Code](https://www.globalfxc.org/docs/fx_global.pdf).
- **Virtu/ITG**: I found no public document with their current screen or formulas. Do not cite them.

### Daily profit explain
- Columns: total, explained, unexplained, then time, prices, rates, volatility, new trades, cancels and amendments. The unexplained part should be small. SECONDARY (encyclopedia): [PnL explained](https://en.wikipedia.org/wiki/PnL_Explained).
- JPMorgan advertised a product control job that validates daily explains and residuals and writes daily, weekly and monthly commentary. VERIFIED: [job page](https://work180.com/en-gb/for-women/employer/jpmorgan/job/557371/emea-rates-product-control-associate).
- Basel compares a desk's risk-model profit with the hypothetical profit on yesterday's positions, over 250 days: green needs rank correlation above 0.80 and a KS distance below 0.09. VERIFIED: [MAR32](https://www.bis.org/committees/bcbs/basel-framework/standard/mar/32/inforce/2023-01-01/published/2020-03-27). Our second set of books is a stricter but simpler relative: it must agree to one cent.
- Attribution users expect effects to add up with no residual. Transaction-based attribution reconciles to the reported return; holdings-based can leave a large residual. VERIFIED: [CFA Institute review](https://www.cfainstitute.org/-/media/documents/book/rf-lit-review/2019/rflr-performance-attribution.pdf). Ours should be transaction-based.

### Trade tickets and blotters
US broker rules ask an order ticket for terms, changes, account, time received, time entered, execution price, time executed, who was responsible, and whether it was discretionary. A blotter lists every purchase and sale with amount, price, date and counterparty. VERIFIED: [17 CFR 240.17a-3](https://www.law.cornell.edu/cfr/text/17/240.17a-3).

### Trade journals
- **TraderSync trade page**, in order: executions, tags for setups and mistakes, price chart with entry, exit, target and stop marked, running profit, exit analysis, notes, then result, return, R and size. VERIFIED: [guide](https://tradersync.com/unlock-the-story-of-your-trades-a-guide-to-tradersyncs-trade-details).
- **Tradervue**: best and worst interim profit; "best exit" moves only the last exit and caps the risk. It refuses a plain "sold at the top" number because it ignores risk. VERIFIED: [exit analysis](https://help.tradervue.com/article/3428-exit-analysis).
- **Edgewonk**: expectancy, profit factor, R, MAE, MFE. VERIFIED: [statistics](https://edgewonk.com/blog/a-deep-dive-into-edgewonk-performance-statistics).
- **Interactive Brokers PortfolioAnalyst**: the pages refused my requests. SECONDARY: search extracts describe realised and unrealised profit by symbol, long and short splits, and allocation and selection effects. Those effects need a benchmark, which we lack.

### Evidence against these tools
- Best exit is hindsight, and the vendors say so. TradesViz says 100% is not the goal and to form one hypothesis, not collect charts. VERIFIED: [exit efficiency](https://www.tradesviz.com/glossary/exit-efficiency/), [MFE/MAE](https://www.tradesviz.com/blog/mfe-mae-charts/). TraderSync calls its results retrospective. VERIFIED: [exit analysis](https://tradersync.com/how-to-analyze-your-trading-exit-analysis-2).
- Cost analysis audits the past and was silent before the 2016 pound flash crash. VERIFIED opinion column: [e-Forex](https://e-forex.net/?p=14143).
- Simple stops lower expected return if prices are a random walk; they can help if prices trend. VERIFIED abstract: [Kaminski and Lo](https://ideas.repec.org/p/hhs/sifrwp/0063.html). Our result is consistent with the first case, but does not prove it. On the other side, a study that models overnight gaps finds stops improve risk-adjusted return in rising markets. VERIFIED abstract: [Arratia and Dorador](https://upcommons.upc.edu/bitstream/handle/2117/169672/stop-loss%20rules.pdf).
- Trend-following gains may owe much to volatility scaling. VERIFIED abstract: [Kim, Tse, Wald](https://econpapers.repec.org/RePEc:eee:finmar:v:30:y:2016:i:c:p:103-124). In our data that scaling did not help, so do not claim it as a benefit.
- Entering on stricter terms than you hold is the best cost saver tested. VERIFIED: [Novy-Marx and Velikov](https://mysimon.rochester.edu/novy-marx/research/ToAatTC.pdf). We already do this (enter at 2, hold at 1). `exit_votes = 1` removes it: 809 trades and -10.9%.

## 5. The trade page for a beginner

Use one real trade: the pound around the Brexit vote. It is already a featured day.

> **We bought the pound three days before Brexit. We planned to lose about $2,380 if the stop was hit. We lost $6,377.**
> 1. **Why:** 20 June 2016. Trend and Value said buy. Three had no view. Net two votes, enough to buy.
> 2. **The plan:** buy $60,267 at half size, because the account was already down. Stop at 1.4158, 3.9% below our price.
> 3. **What happened:** bought at 1.4740 on 21 June. Up $526 on 23 June. On 24 June the price was 1.3704, already past the stop. We could only sell at the next fixing, 1.3187.
> 4. **The bill:** price -$6,351, interest and financing -$4, costs -$23. Total -$6,377.
> 5. **Plan against real:** 2.7 times the planned loss. $4,237 was lost by the fixing that triggered the stop. Another $2,114 went while waiting for the next one.
> 6. **What this teaches:** a stop is a request to sell, not a promised price.

Chart: price line, with the entry, the stop level and the exit marked. Put the words on the chart. Hide R, MFE and MAE behind "For traders". Never show "best possible exit". Show "what happened next" only after a click, as the day view already does.
Add one good trade beside it: sold yen, 11 October 2012 to 3 January 2013, +$23,942, 4.9 times the planned loss. Picking only a disaster would also mislead.

## 6. Check of every number in reports/development.md

**Recomputed and correct:** end balance -7.4%; yearly -0.59%; range -2.07% to +0.95%; swing 2.83%; Sharpe -0.21; largest fall 10.83%; 577 trades, 224 wins, 38.8%; average win $1,892 and loss $1,409; 31 of 144 months; costs $50,244; financing $17,470; all four cost multiples; the three simple choices; five removal gains (0.44, 0.16, 0.64, 0.99, 0.08); worst loss 0.74%; yearly price, interest and cost totals. I did not rerun the study's own 999 fakes or its corrected p values. My 300-shift check put Storm above every fake.

**Wrong**
1. **The page says the worst trade lost 1.5 times the plan. The truth is 2.7 times.** `lossNote` in `web/src/lib/results.ts` divides the biggest loss as a share of balance (NOK, 0.74%) by the standard 0.5%. The pound trade was planned at 0.25%, because the account was at half size. Compute the largest `-net_pnl / planned_loss` over trades. 20 of the 35 stopped trades lost more than planned; the median stopped trade lost 1.11 times the plan.
2. **"Hold all nine: equal amounts, no decisions" is false.** Sizes follow volatility and stops are on. It made 58 trades and 50 ended at a stop. Call it "Always buy all nine, same sizes and stops".
3. **Largest fall by year starts at the year's first fixing**, so it misses a fall from the previous close. 2006 should be -5.5%, not -5.4%. 2014 should be -1.9%, not -1.7%. Other years do not change at one decimal, 2008 included.

**Misleading**
4. **The simple choices carry much more risk.** Average exposure is 0.29 for us, 0.76 for hold-all, 0.61 for Carry, 1.12 for Trend. At our swing they would have lost about 7.6%, 11.0% and 13.0%. Hold-all has the same Sharpe ratio as us, -0.21. We did not beat it by skill; we held less.
5. **The cost table flattens at 3 times** (-13.1%, then -13.4%) because the 12% pause and the halving rule cut trading. Without account limits: -0.6%, -6.4%, -11.9%, -17.1%. Show both columns.
6. **Claim 3 "Risk limits work: Pass" is broader than its evidence.** The 12% pause and the monthly limit never fired in the headline run. The daily limit was reached once (20 June 2013) and changed nothing. The unit tests and drills cover them; the replay does not. Say "No order broke a limit. Three of the limits were never needed in this period."
7. **"Gain from having it" is positive for all five factors while the system loses.** The report warns about this below the table. Put Fair share first, and say that it adds up to -0.49% a year, the result without account limits, not to -0.59%.
8. **"Costs included: $50,244" understates their effect.** Setting costs to zero moves the result by 9.0 points, because the drawdown rule reacts. Say "paid" for the ledger number and "effect" for the replay number.

**Poorly named**
9. "Financing" is our markup only. Call it "Financing markup". "From interest" is after that markup; show interest earned (+$37,031) and the markup separately.
10. "Yearly return" is the average day times 252. Compounded it is -0.64%. The data has 256 fixings a year. The difference is tiny; the label should say "average".
11. "Largest fall" needs its dates: 15 November 2005 to 23 December 2016. It is an eleven-year slow leak, not a crash.

**Missing by professional standards:** profit before charges; value traded per year (11.3 times the balance); average exposure (0.29); time at half size (41% of fixings); time below the peak (11.1 years); profit factor (0.85); break-even win rate for this win/loss size (42.7%, against 38.8%); median holding time (4 fixings); break-even cost ("none").

## 7. Features, best first

| # | Name | User sees | Who does it | Inputs, formula, output | File | Rubric | Hours (one person) | Proof | Best argument against |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Where the money went | A five-step bridge from $0 to -$73,683, then the factor-by-source table | Profit explain at banks (section 4) | Ledger arrays; fair share applied to price, interest, markup and costs. `money.json` | new `review.py`; `export.py`, `report.py`, `results.tsx` | Backtest 25, explanation 15. Turns a fail into a lesson | 2 | Columns sum to the ledger to one cent; factors sum to the no-limits replay | Fair share is a convention. Interactions are split evenly, not caused |
| 2 | The whole system against its fakes | "With votes on the wrong dates, 477 of 999 fakes did as well or better" | Our own Lineup, extended. I found no vendor page that shows this | Shift all five votes together, 999 times; rank net profit | `evidence.py`, `results.tsx` | Backtest 25 | 1.5 | A planted perfect signal must rank first; a zero shift must equal the real run | Not preregistered. Shifting breaks the link to interest rates |
| 3 | One trade, start to finish | The Brexit story above | TraderSync, Tradervue, Abel Noser drill-down | `Trade` plus daily prices; plan, path, bill, loss divided by plan | `export.py` (`trades.json`), `day.tsx` | Decision 25, risk 15, demo 15 | 2.5 | Bill sums to `net_pnl`; daily path ends at `price_pnl` | A chosen story can mislead. Show one loss and one win |
| 4 | Fix the wrong labels | Correct 2.7 times, honest names, risk-matched comparison | Standard practice | Section 6 | `results.ts`, `metrics.py`, `report.py` | Code 20, backtest 25 | 1 | Brexit trade gives 2.68; year table starts from the prior close | None |
| 5 | Did the safety rules help? | Four rules, each off once: helped, hurt, can't tell, never used | Kaminski and Lo's stop test | Replays with one rule off, plus range | `review.py`, `report.py` | Risk 15 | 1.5 | Rule off equals a hand-built replay; fair shares add up | Looks like tuning. State that no rule changes |
| 6 | Storm's 21 storms | Bars per episode, one towering over the rest | Attribution drill-down | Daily gain from Storm, grouped by episode | `evidence.py`, `factors.tsx` | Backtest 25 | 1 | Episode and calm-day gains sum to $106,103 | Dropping the best event weakens any result |
| 7 | Exception list | Trades that lost more than planned | BTCA outlier flags | `-net_pnl > planned_loss` | `report.py` | Risk 15 | 0.5 | 20 stopped trades flagged | A long table few will read |

Rows 1 to 4 take about 7 hours. If time is short, do 4, 1, then 3.

**Timing:** the freeze file fingerprints the code. Add any of this before `showwork freeze`. New exhibits must be listed in the preregistration as added after seeing development results.

## 8. Prototype verdicts

1. **Where the money went: build.** It ran on the first try and the columns reconcile. The factor table says something new in every row.
2. **Whole-system fakes: build, with the label "looked at afterwards".** 522 of 999 beaten. 300 shifts, run with and without limits plus a Storm shift, took 18 seconds. With limits on, the real system beat 39% of 300.
3. **One trade: build, but change it.** Drop R, best exit and excursions from the main view. The planned loss, real loss and waiting day carry the story.

**If only one:** Where the money went. It answers the first question every judge will ask.

## 9. Do not build

- **Best exit or exit efficiency.** Hindsight, and it invites tuning.
- **Holding-length chart as a finding.** The landmark test above shows it is an illusion.
- **Currency league table.** Noise, 16%.
- **Stop or size optimiser.** Breaks the promise and fits the past.
- **Peer benchmarks, arrival-price or impact analysis.** We have one reference rate a day and no real fills.
- **Allocation and selection attribution.** Needs a benchmark we do not have.
- **A full daily explain screen.** It works: on 24 June 2016 four positions lost $6,006 on price, matching the ledger exactly. But our second set of books already proves this. Show it as one line on the day view at most.
- **Mood tags and notes.** A rule system has no moods.

## 10. What I could not find
Virtu/ITG formulas; the PortfolioAnalyst pages; Perold's original text; a published break-even cost formula to cite; a firm that publicly shows whole-system timing fakes. A direct study that criticises excursion analysis did not turn up; the criticism above comes from vendors' own caveats.
