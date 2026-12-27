# Risk and scenario tools: what to copy, tested on our own data

**Labels.** VERIFIED: I read the page or its extracted text. Some were read from copies saved earlier today by a previous worker. SECONDARY: search extract or second-hand. INFERENCE: my judgement. OUR DATA: my throwaway scripts, development period only (2005-01-03 to 2016-12-30). Nothing after 2016 was loaded. No repository file was changed.

**Two views of the book.** *Held* is what the account owns after today's fills. *Ordered* is what the page shows: the position wanted at the next fixing. I tested both. My replay matches the published run (-7.4%, 577 trades), and my rebuilt held book matches the engine's gross exposure to 1e-15.

**Short answer.** Build one thing: a line that says how much of the book is a single bet on the dollar. On our data that one bet explains 81% of twelve years of daily price swings. No factor was asked to make it, and no page mentions it. A book with random directions would score about 60%, so print that beside it.

---

## 1. Findings: what firms and vendors actually do

### 1.1 Is it one bet?
| Practice | Concrete form | Source |
|---|---|---|
| Split risk by common factor, not by position | Aladdin shows seven funds with the same 12% risk, then the same funds as bars split by market, rates, FX and so on. The first chart hides what the second shows | VERIFIED https://www.blackrock.com/aladdin/platforms/solutions/aladdin-wealth/insights/risk-layers |
| Split risk, and changes in risk, by any grouping or factor | Axioma Risk; it also runs what-if trades and hedges | VERIFIED https://www.simcorp.com/solutions/axioma-solutions/axioma-risk |
| Add up risk by position | Contribution = w x (Cov w) / sigma. The parts add to the total. A negative part means the position offsets others | VERIFIED https://raw.githubusercontent.com/braverock/PerformanceAnalytics/master/R/StdDev.R |
| The same in open-source Python | Riskfolio-Lib has `Risk_Contribution` and `Factors_Risk_Contribution` | VERIFIED https://raw.githubusercontent.com/dcajasn/Riskfolio-Lib/master/riskfolio/src/RiskFunctions.py |
| Dollar factor | The average change of the dollar against the other currencies. In 13 developed countries, dollar plus carry terms explain 61% of monthly moves on average. Without the dollar the average falls to 7% | VERIFIED https://conference.nber.org/conf_papers/f70000/f70000.pdf |
| First common factor in currency portfolios | A "level" factor, almost the average return on all foreign currencies. It explains 70% of common variation | VERIFIED https://rodneywhitecenter.wharton.upenn.edu/wp-content/uploads/2014/04/0908.pdf |
| Split a G10 trade into a dollar part and a dollar-neutral part | Done for carry. Most of carry's result came from the dollar part, and the two parts have different risks | VERIFIED https://business.columbia.edu/sites/default/files-efs/pubfiles/6378/Daniel.Hodrick.Lu.Carry%20Trade.Critical%20Finance%20Review.2017.pdf |
| Regulator's shortcut | Net open position = the larger of total longs and total shorts. Capital is 8% of it | VERIFIED Basel MAR40.60-61 https://www.bis.org/committees/bcbs/basel-framework/81300/chapter-no-footnotes.pdf |
| FX prime brokers | They cap each client's net open position (NOP) and daily settlement, and track usage | VERIFIED https://www.gfma.org/wp-content/uploads/2026/08/gfxd-fxpb-limit-monitoring-recommend-practices-aug-2026-1.pdf |
| Trader teaching | Long EUR/USD plus short USD/CHF at 1% each is one 2% bet | VERIFIED https://investinglive.com/education/the-hidden-risk-of-correlated-positions-how-new-prop-traders-can-accidentally-double-their-exposure/ |

"How many separate bets" has two common formulas. Both did badly on our data (section 3.5).
- **Diversification ratio squared:** (sum of |w| x sigma)^2 / (w' Cov w). Read as the number of independent risk sources. SECONDARY for the original claim, restated in https://mural.maynoothuniversity.ie/id/eprint/6526/1/PM-Maximising.pdf (VERIFIED that it restates it).
- **Effective number of bets:** the exponential of the entropy of risk shares across uncorrelated factors. VERIFIED https://portfoliooptimizer.io/blog/the-effective-number-of-bets-measuring-portfolio-diversification/

### 1.2 Scenarios and historical replays
- BarraOne sells three things side by side: stress impact, pre-trade what-if, and sources of risk. VERIFIED https://www.msci.com/documents/1296102/6174917/MSCI+BarraOne+Factsheet.pdf
- Bloomberg PORT offers four kinds of scenario: factor-based, full valuation, macroeconomic and climate. VERIFIED https://professional.bloomberg.com/products/bloomberg-terminal/portfolio-analytics/ . A PORT fact sheet describes twelve ready-made scenarios and a grid of scenario against profit. SECONDARY (site did not resolve for me): https://ftl.hsu.edu.hk/wp-content/uploads/2019/10/port_scenario_analysis_fact_sheet.pdf
- FactSet publishes the recipe: exact dates, then the moves. Its 1990 Gulf War scenario runs 1 to 23 August 1990 and includes the dollar index at -2.64%. VERIFIED https://insight.factset.com/stress-test-your-portfolio-using-1990-and-2003-middle-east-conflict-scenarios
- BlackRock's steps: define the event, define outcomes, check plausibility, imply the other moves from history, then apply to holdings. VERIFIED https://www.blackrock.com/aladdin/platforms/solutions/aladdin-wealth/making-of-a-market-driven-scenario
- Interactive Brokers' Stress Test report moves every price by 3, 5, 10, 20 and 30% each way. VERIFIED https://www.interactivebrokers.com/campus/glossary-terms/stress-test-report/
- In a central-bank survey of large banks, just over half used stress tests to set limits. Two-thirds said a result had led them to hedge or unwind. VERIFIED (dated) https://www.bis.org/publications/cgfs-paper-18-survey-stress-tests-and-current-practice-major-financial-institutions.pdf

### 1.3 Reverse stress tests
- Definition: start from the bad outcome, then look for what causes it. VERIFIED https://www.bankofengland.co.uk/-/media/boe/files/paper/2020/december/gl-institutions-stress-testing.pdf
- SimCorp's guide asks for the worst plausible scenario and how likely it is. VERIFIED (landing page, not the paper) https://www.simcorp.com/resources/insights/white-papers-and-reports/Reverse-Stress-Testing-A-Practical-Guide
- For a simple book under normal returns, the most likely path to loss L is -L x Cov w / (w' Cov w), at L / sigma standard deviations. INFERENCE (my algebra). The general problem is in VERIFIED https://www.financialresearch.gov/working-papers/files/OFRwp0007_GlassermanKangKang_StressScenarioSelectionbyEmpiricalLikelihood.pdf

### 1.4 What-if tickets and limit dashboards
- A Bank of England handbook on currency reserves says the ideal is a screen where a manager enters a proposed trade and sees its effect first. It describes a soft limit, for example 80 under a hard limit of 100. It says the most common limit usage seems to be about one-third. VERIFIED https://www.bankofengland.co.uk/-/media/boe/files/ccbs/resources/foreign-exchange-reserves-management.pdf
- Interactive Brokers lets a user copy the real portfolio, edit it, and compare. VERIFIED https://www.interactivebrokers.com/en/trading/risk-navigator.php . Numerix does before-and-after trade analysis. VERIFIED https://www.numerix.com/oneview-market-risk
- FX risk job adverts repeat the same duties: watch limit usage, run stress tests, escalate excesses. SECONDARY (the adverts I tried to open failed).
- Man Group lists value at risk, sensitivities, diversification, stop-loss limits, margin and liquidity as separate jobs for its risk team. VERIFIED https://www.man.com/insights/many-hats-multi-strat-risk

### 1.5 Ranking alerts so people read them
- The UK safety regulator advises about three priority levels, roughly 5% high, 15% medium, 80% low, ranked by what happens if nobody acts, each with a defined response. VERIFIED https://www.hse.gov.uk/pubns/chis6.pdf
- Prometheus groups similar alerts into one, and mutes those caused by a bigger alert already firing. VERIFIED https://prometheus.io/docs/alerting/latest/alertmanager/
- Google: every page must need action. VERIFIED https://sre.google/sre-book/monitoring-distributed-systems/
- Credit Suisse and Archegos: one exposure was over ten times its limit by April 2020, and the scenario limit was broken almost weekly. The report says senior staff received so much data that it was hard to digest. VERIFIED (first third of the report) https://www.sec.gov/Archives/edgar/data/1159510/000137036821000064/a210729-ex992.htm . The UK regulator adds that staff discounted breaches because they doubted the model, and the doubts proved unwarranted. VERIFIED https://www.bankofengland.co.uk/-/media/boe/files/prudential-regulation/regulatory-action/final-notice-from-pra-to-credit-suisse.pdf

### 1.6 Margin and liquidity
CME SPAN 2 combines a historical-loss part and a stress part, then adds liquidity and concentration charges. SECONDARY (CME pages timed out): https://www.cmegroup.com/clearing/risk-management/span-overview/span-2-methodology.html . We have no broker, no volume and no bid-ask data, so neither can be computed honestly.

---

## 2. Feature table, best first

Hours are rough estimates for one person with coding agents.

| # | Name | What the user sees | Who does it | Inputs, formula, output | File | Rubric line, and why a judge notices | Hours | Test that proves it | Best argument against |
|---|---|---|---|---|---|---|---|---|---|
| 1 | **One bet or many?** | "Six positions. 97% of their risk is one bet: the dollar rises." | Aladdin, Axioma, academic dollar factor (1.1) | Weights w; covariance C of daily returns, 60-fixing half-life, known at t; equal basket e of all nine. Share = (w'Ce)^2 / ((w'Cw)(e'Ce)). Also one period total, beside its random-direction baseline | new `exposure.py`; `export.py`; `day.tsx`, `results.tsx` | Risk 15, demo 15. It answers the first question a finance judge asks about nine dollar pairs | 2.5 | One currency pair long and short at equal beta gives 0. The basket itself gives 1. Dollar part plus the rest equals total variance. Changing tomorrow's price changes nothing today | The basket contains the currencies we hold, so the share is partly built in |
| 2 | **Held now, ordered next** | "Still holding 9.8% short until the next fixing. Then: out." | Prime brokers separate live positions from pending changes (INFERENCE) | Held weight = signed units x price / equity, after today's fills | `types.py` or `export.py`; `day.tsx` | Risk 15, code 20. It fixes a false sentence on the page | 0.75 | Sum of absolute held weights equals `Result.gross` every day | Two numbers per currency may confuse. Show the second only when they differ |
| 3 | **Which limits were ever tested?** | A table: limit, closest we came, times it acted | Reserve managers, bank risk teams (1.4) | Highest usage and trigger count for each limit | `study.py`, `report.py` | Risk 15, backtest 25. It says "never tested" where that is true | 1 | A made-up path that trips each limit once must show 1 in every row | A row of zeros can look like wasted limits |
| 4 | **Has this book seen worse?** | "Hold this book through its worst past month and it loses 9.7%." (example wording) | FactSet, Bloomberg PORT, BarraOne (1.2) | w times every 20-fixing return already seen by t. Output: worst loss and its date | `exposure.py`, `day.tsx` | Risk 15, demo 15. A real date is easier to grasp than a statistic | 1.5 | Adding future prices cannot change an earlier answer. A one-position book matches a hand calculation | October 2008 wins about half the time. It also assumes nobody trades for 20 fixings |
| 5 | **What this order changes** | "This order takes the dollar share from 59% to 81%." (real: NOK, 10 November 2010) | BarraOne, IBKR, Numerix, BoE handbook (1.4) | Feature 1, with and without the order | `exposure.py`, `day.tsx` | Risk 15. Same maths, one extra line | 0.5 | Removing the order returns the first number | Most orders give the same answer (80% add to the dollar bet) |
| 6 | **A real price-jump warning** | "1 price needs a look" in the run log | First-round firms research; our own drill claims it | One-fixing move above that currency's stress jump. Warn, never delete or block | `data.py`, `cli.py`, `drills.py` | Code 20, risk 15. The drill would then test a control that exists | 0.5 | Flip one price in a copied file: it warns. Real 1999-2016 data: no warnings | A real shock looks like a bad price. Hence warn only |

**Order of work:** 2, 1, 5, 3, 6, 4. Total 6.75 hours. If time is short, build only 2, 1, 5 and 3 (4.75 hours).

**Do this before freezing.** `freeze.py` fingerprints every file in `src/showwork`. There is no `freeze.json` yet. Adding these files after the freeze would block the final test.

### A real criticism of each feature
1. Verdelhan drops a currency from the basket when testing that same currency, to avoid a mechanical link. VERIFIED (paper above, data section). Our own version of that check cuts the share from 81% to 59%.
2. No published criticism found. The risk is clutter.
3. The BoE handbook warns that people react to limits in opposite ways: some always use all of it, others stay far below. VERIFIED (handbook above). A usage number alone says nothing about skill.
4. A BIS review says stress results are hard to interpret without a probability, and that they assume nobody trades during the shock. VERIFIED https://www.bis.org/publications/messages-academic-literature-risk-measurement-trading-book.pdf . A September 2026 paper finds standard scenario tables can badly understate risk. VERIFIED https://arxiv.org/pdf/2609.37273
5. The handbook says live what-if systems may not be practical, and a daily position report is usually enough. VERIFIED (handbook above).
6. Price moves that trip data checks are sometimes real. SECONDARY: already in our `docs/research/firms.md`.

---

## 3. Prototype results (OUR DATA)

Scripts: a temporary folder (`base.py`, `an.py` to `an7.py`). They run in seconds.

### 3.1 One bet or many? Verdict: BUILD
| Measure | Result |
|---|---|
| Fixings with at least one position | 2,724 of 3,073 |
| Fixings with two or more | 2,272, average 3.5 positions |
| All positions on the same side of the dollar | 66% of those |
| Dollar share of forecast risk, median | 81% |
| Fixings where the dollar share is over 80% | 52% |
| By number of positions, median: 2 / 3 / 4 / 5 / 6 | 66 / 72 / 86 / 92 / 94% |

More positions made the book *less* spread out, not more.

**Does the forecast come true?** Yes. I set the share at fixing t and measured it on the move to t+1.

| Forecast share | Days | Share of real swings explained |
|---|---|---|
| under 20% | 284 | 8% |
| 20 to 50% | 410 | 33% |
| 50 to 80% | 785 | 69% |
| over 80% | 1,245 | 91% |

- **Whole period: 81%** of the variance of daily price profit (block bootstrap 74 to 85%).
- Forecast size was right too: actual swings were 0.98 times forecast.
- The answer barely moves with the averaging window. The median is 81 to 82% for half-lives of 20, 60, 120 and 250 fixings.
- Price profit was -$43,001: about -$10,300 from the dollar bet and -$32,700 from the rest.

**Controls. These matter, because 81% alone oversells it.**
- Flip each currency's direction at random for the whole period: median 58%. Only 0.6% of 512 tries reached 81%.
- Random direction for every position every day: median 62%, highest of 199 tries 68%.
- Basket made only of currencies *not* held: 59% instead of 81%.
- So roughly 60 points come from trading everything against the dollar. About 20 more come from our votes lining up.

**Both views.** The medians are the same in the held and ordered books. Single days are not. On 901 fixings (29%) an order is pending. The dollar share differs by over 10 points on 471 of them, and over 25 points on 233. Worst case, 7 July 2009: held 0%, ordered 92%. **Label which book the number describes. I would show held, then "after the next fixing".**

**Good demo days**
- 17 November 2005: six shorts, 97% dollar.
- 7 July 2009: four positions, 0% dollar, a truly spread book. The next order turns it into 92%.
- 24 June 2016 (Brexit vote, already featured): held five positions, 93%. After the ordered exits, three positions, 50%.

### 3.2 Held now, ordered next. Verdict: BUILD (it is a bug fix)
- When the order is "close", the page says no money was put at risk, so planned and stress loss are both zero. The account still owns the position until the next fixing.
- This happens **576 times on 486 fixings**. The largest was 24.8% of the balance.
- The next move on those positions ranged from -0.36% to +0.28% of the balance. Small, but not zero.
- The reverse happens 577 times: the page shows a size the account does not own yet.

### 3.3 Which limits were ever tested? Verdict: BUILD
| Limit | Closest we came | Times it acted |
|---|---|---|
| Position cap 30% | 25% | 0. Planned loss set 518 sizes, stress loss 59 |
| Gross 150% | 116% | 0 |
| Net dollar 75% | reached, and drifted to 78% on price moves | the exposure limits cut 14 orders and refused 43 |
| Down 1.5% in a day | -1.56% on 20 June 2013 | 1 day, and no order was waiting |
| Down 4% in a month | -2.0% | **never** |
| 6% below peak, half size | passed | 30 switches; half size on 1,273 of 3,073 fixings (41%) |
| 12% below peak, close all | 10.8% | **never** |
| 20% below all-time high | 10.8% | **never** |

The surprise is the 41%. The system spent two-fifths of the period at half size, and the report does not say so.

### 3.4 Has this book seen worse? Verdict: CHANGE, then build if time allows
Using only moves already seen on that day, held book:

| Horizon | Median worst replay | Worst 5% of days | Worst |
|---|---|---|---|
| 1 fixing | -0.9% | -2.2% | -3.3% |
| 5 fixings | -1.7% | -4.9% | -9.5% |
| 20 fixings | -3.1% | -9.7% | -18.5% |

- One-day numbers are too small to interest anyone. **Use 20 fixings.**
- One-day check: the real next day was worse than the worst replay once in 2,724 days (17 March 2008).
- With the full library, three October 2008 dates win 52% of the time. A list of ten scenarios would be padding. Show one.
- The -18.5% is the August 2012 book held through October 2008. That is past our 12% pause, but it assumes no exits for 20 fixings. Say so.
- Do not show 2015 or 2016 shocks on earlier days. That is hindsight.

### 3.5 Tried and dropped
- **Reverse stress test ("what would it take to lose 12%?").** The median answer is an 84-sigma day, or a 57% dollar move. Even the riskiest book needed 11.8%, against a largest one-fixing dollar move of 4.3%. True, but useless. It also points at the wrong danger: the real 10.8% fall took 2,844 fixings, with no day worse than -1.56%. **We were worn down, not shocked.** Put that sentence in the report instead.
- **Effective number of bets.** The recommended version says 5.0 bets for books of five or more same-side positions that are over 80% dollar. It simply counts positions. The article above also says it tends to overstate diversification.
- **Diversification ratio squared.** The median is 1.5 bets, which sounds right. But on 17% of days it reports *more* bets than positions, because long and short positions cancel (7.2 "bets" from four positions on 7 July 2009). It was defined for long-only books.
- **Risk bars per currency.** Correct, but dull: the shares are usually close to equal, and only 10% of days have an offsetting position.
- **What-if ticket as its own screen.** Of 577 orders, 80% raised the dollar bet and 12% lowered total risk. The median order added 73% of its stand-alone risk. Good for one line, not a screen.

---

## 4. If only one feature
**One bet or many?** It is our known weak spot, and the number is large, stable and checked out of sample. The maths is one line of numpy, so a finalist can explain it and change it live. It changes no trade. It also fits the project: we found something unflattering, compared it with random, and printed both.

Suggested wording for the results section: *"Four-fifths of our daily ups and downs were one bet: the dollar. Random directions would give about three-fifths. Nine currencies did not give us nine chances."*

---

## 5. Do not build
| Idea | Why not |
|---|---|
| A dollar-share limit, or sizing by correlation | It changes trades, and the rules are frozen. Name it as the first thing to test next |
| Reverse stress screen, effective number of bets | Section 3.5 |
| Value at risk as a headline | A fourth loss number beside planned, stress and realised, and it hides the dollar story |
| A correlation heat map | 36 cells to say "they move together" |
| A library of ten or more scenarios | October 2008 wins half the time |
| Margin or liquidity panels | No broker, volume or spread data. We would be inventing numbers |
| An alert centre | About nine cells a day and one reader. Use the ranking idea only: one line, worst first |
| AI-written risk commentary | Vendors sell it, but `DESIGN.md` rightly bans reasons that do not come from the numbers |

---

## 6. Mistakes found in our design, documents or claims

1. **The page says no money is at risk while the account still holds the position.** 576 cases. `web/src/components/day.tsx`, `Risk`. See 3.2.
2. **The "upside-down price" drill shows a control the system does not have.** The jump check exists only in `drills.py`. `data.py` never calls it, so a real bad price would go straight through. Build feature 6 or reword the drill. No real one-fixing move from 1999 to 2016 exceeded its currency's stress jump. The closest were GBP (7.8% against 8%) and CHF (16.2% against 17%).
3. **"In a jump 2%" is not a ceiling.** A stop seen at fixing t fills at t+1, so the loss can span two fixings. The pound fell 11.3% from 23 to 27 June 2016 against our 8% jump. A full-size position would have lost 2.8%, not 2%. The Australian dollar passed 8% over two fixings four times in October 2008. No trade of ours lost that much (worst 0.74%). Reword to "in a one-fixing jump of the size we assume".
4. **There is no stress figure for the whole book.** Each trade is capped at 2%, but they add up. If every position hit its own jump together, the held book would have lost up to 11.2% (28 August 2012), and more than 6% on 341 fixings. That is an extreme upper bound, since it assumes both sides lose at once. If all nine currencies jumped the same way against the dollar, the worst was 7.9%.
5. **Claim 3, "Risk limits work", is worded too strongly.** `PREREGISTRATION.md` also requires every pause to start and end on the right day. `study.check_limits` checks sizes and exposure, not pauses, and `export.py` sets the pass to `True`. Unit tests cover pauses on made-up data. The monthly and 12% pauses never fired in this period. Say "passed where tested", and show table 3.3.
6. **The report does not say the system ran at half size for 41% of the period.** This matters when anyone compares its 2.8% yearly swing with other systems.
7. **`DESIGN.md` does not list the dollar bet under known weak points.** Add it, with the 81% and the 60% baseline.
8. **Net exposure reached 78% against a 75% limit.** Not a rule break: prices moved after entry, and no order was placed that raised it. The report should say the limit applies to new orders.

---

## 7. What I could not verify
- MSCI's RiskManager and RiskMetrics pages showed a bot check, which I did not try to pass. Only the BarraOne fact sheet opened.
- CME's margin pages timed out. The Bloomberg PORT guides did not resolve. I saw no live vendor screen.
- The original papers behind both "number of bets" formulas. I read restatements only.
- How a named FX desk shows its dollar concentration. I found the method in papers and vendor tools, not a real desk's screen.
- The final period. Every number here is for 2005 to 2016 only.
