# The life of a strategy inside a firm

Research for the second round, 28 Dec 2026. Development data only (2005-01-03 to 2016-12-30). Nothing after 2016 was loaded or computed.

**Labels.** VERIFIED: I opened the source. Web pages were mostly read through an extraction tool, so I paraphrase; code and PDFs marked "text" were read directly. SECONDARY: search snippet or someone else's summary. INFERENCE: my reasoning. MEASURED: my own run on our development data. Prototype scripts are in a temporary folder.

## Answers first

1. **Build the sealed envelope.** Before the final test, write down what each possible result will mean and how often each reading would be wrong. The code already computes the interval it needs.
2. **The final test probably cannot tell a small edge from none. It can rule out the monthly target.** At our size of swings, a no-skill system gives "can't tell" about 96% of the time. A system with a Sharpe ratio of 0.5 gives it about 65% of the time. The 0.33% a month target needs a Sharpe ratio near 1.48.
3. **A cone is a good picture and a bad alarm.** If you watch a 95% cone every day for ten years, 46% of no-skill paths step outside it at some point. Read it once, at the end.
4. **Do not build a CUSUM alarm.** The published setting would falsely condemn a Sharpe 0.5 system 66% of the time over ten years.
5. **Storm's pass rests on 2008.** 75% of its gain came in that one year. Without 2008 it beats 886 of 999 fakes, not 997. The page should say so.
6. **The development loss is almost exactly the bill.** Before trading costs and financing the system lost $5,970 on $1,000,000 in twelve years. Costs and financing were $67,713, which is 92% of the loss.
7. **One published number is wrong for our system.** The page says about 44% of months would reach the target with no skill. At our actual swings it is 25% to 34%.

---

## 1. Findings: what firms and platforms do

### 1a. The stages

| Stage | What happens | Who, and evidence |
|---|---|---|
| Idea | Start from a hypothesis, then look for data to test it. A signal should have low correlation to existing strategies and a positive Sharpe ratio. | Winton. VERIFIED [1] |
| Gate | A white paper with objective, analysis and key metrics, then forms, then management review: approve, reject or change. Correlation to existing models must be under a threshold. | Two Sigma, from the SEC order. VERIFIED in round one, `docs/research/firms.md` |
| Automated gate | A list of named checks, each with a value and a limit. | WorldQuant BRAIN, Quantopian. See 1b |
| Quarantine | About six months of out-of-sample results before a strategy is considered for money. | Quantopian staff. VERIFIED [2] |
| Quarantine | Start small or unstaked. Unstaked models are still scored, so a record builds before money is at risk. | Numerai. VERIFIED [3] |
| Live check | Overlay the live curve on a backtest of the same dates. Score the gap with return correlation (0.8 or more is good) and yearly DTW distance (below 0.2 is decent). | QuantConnect. VERIFIED [4] |
| Decay | Compare losses with what the expected Sharpe ratio allows. | CFM and Winton. See 1c |
| Retirement | Winton says a fast signal can be switched off and a new experiment started. | VERIFIED [1] |

US bank rules use the same life cycle. SR 26-2 replaced SR 11-7 on 17 April 2026 (SECONDARY for the date). Its text covers conceptual soundness, outcomes analysis, ongoing monitoring and a model inventory. A model that no longer performs as expected may need an overlay, adjustment or redevelopment. VERIFIED text [5]. It applies to banks, not to us.

MLflow stores a version number, alias such as `champion`, tags such as `validation_status:approved`, a link to the run that made it, and notes. VERIFIED [6]. Its old Staging and Production stages are deprecated in favour of aliases and tags (SECONDARY, MLflow issue 10336).

**What I could not find.** No public approval form from Man AHL, AQR, CFM, Millennium or Citadel. No public description of their retirement rule. Citadel's research page and four job boards refused access, so I have no verified job description that names decay monitoring. Recruiter listings for unnamed funds do list monitoring live signals and attribution (SECONDARY). I found nothing on a product called "Deflow".

### 1b. What a real tear sheet or gate contains (question 1)

**WorldQuant BRAIN.** The official pages need an account, so I did not open them. A 2026 paper prints the platform's fields for five real submissions: assessment, Fitness, Sharpe, return, turnover, drawdown, margin, sub-universe Sharpe (value / limit) and self-correlation (value / 0.70 limit). VERIFIED text, Table 3 [7]. A public tool lists the pass marks as Sharpe above 1.25, fitness at least 1, turnover 1% to 70%, and weight spread across instruments. VERIFIED as that tool's claim, not WorldQuant's [8]. Fitness is Sharpe x sqrt(|return| / max(turnover, 12.5%)) (SECONDARY).

*The useful idea is the layout: observed value next to its limit.* The same paper also audits whether results are stable by year. A best-to-worst yearly ratio above five earns a dated warning.

**Quantopian contest.** Nine checks. VERIFIED [9]
- Largest position at most 5% (98th percentile of days), never above 10%.
- Gross leverage 0.8x to 1.1x, daily turnover 5% to 65%, net exposure at most 10%.
- Beta to the market at most 0.30, sector exposure 0.20, style exposure 0.40.
- At least 95% in tradable stocks, and a positive total return.
- More than 504 trading days.

**pyfolio** (read in source, VERIFIED [10]). Table of return, volatility, Sharpe, Calmar, stability, worst fall, omega, Sortino, skew, kurtosis, tail ratio and value at risk. Charts of cumulative return with cone, rolling volatility and Sharpe, worst falls, monthly heatmap, yearly returns, exposures, turnover, sensitivity to slippage, trade lifetimes and named crisis periods.

**alphalens** (read in source, VERIFIED [11]). Return by signal bucket, information coefficient over time and by month, turnover, rank autocorrelation, and results by group.

**Numerai.** Contribution beyond the other models (MMC) is scored apart from raw correlation (CORR). Reputation is a trailing one-year average. Score history is permanent, even after a model is paused or archived. VERIFIED [3][12]

**What our factor table already has:** question, reason, gain, range, fair share, fakes beaten, corrected p, verdict. Fair share plays the role of MMC. That is more than most tear sheets offer on luck.

**What is missing and worth adding:**

| Field | Why it convinces | Our numbers (MEASURED) |
|---|---|---|
| Share of the gain from its best year | Shows when one event carries the result | Storm 75% (2008), value 92% (2008), trend 130% (2008) |
| Gain without the best year | Same test, stated as a result | Storm +0.27% a year, trend -0.14% |
| First half and second half | Shows decay | Storm +1.91% then +0.06% |
| How often it speaks | Storm is silent on most days | Storm 4% of votes, crowd 14%, trend 100% |
| Overlap with the other factors | The Two Sigma test | Largest is trend against value, -0.39 |
| Smallest gain the final test could find | Says what the test can settle | Storm about 0.8% a year, the others 1.1% to 2.7% (80% power, one-sided 5%, normal approximation, before correcting for five tries) |
| Decision and what would change it | The point of a gate | See 1d |

Skip information coefficient and signal buckets. They suit rankings of hundreds of stocks. We have votes of -1, 0 and +1 on nine currencies.

### 1c. "Unlucky" or "broken" (question 2)

**CFM has written the exact test.** "You are in a drawdown. When should you start worrying?" (Rej, Seager, Bouchaud, 2017). VERIFIED text [13]
- Assume a Sharpe ratio. Compute the depth and length of drawdown that happens only 5% of the time over ten years.
- Their fits: 5% length = 2.14 / Sharpe^2 years. 5% depth = 1.50 / Sharpe, in units of yearly volatility.
- With a Sharpe ratio of 0.5 there is a 5% chance that the drawdown lasts seven years or more.
- They say plainly that the test cannot separate bad luck from an overestimated Sharpe ratio.

**Winton gives the same rule in words.** A fast signal with a supposed Sharpe of 2 that loses for a few months suggests something is wrong. A slow one at 0.5 can be down for more than a year without that meaning failure. VERIFIED [1]

**Man Group** simulated Sharpe 0.5 managers at 10% volatility. 97.1% fall at least 10% within ten years, 43.0% fall 20%. If skill never changes, total return separates good from bad better than drawdown. If skill can vanish, a drawdown rule does better in monthly checks. VERIFIED [14]

**AQR** shows that a true Sharpe of 0.4 still has a 10% chance of making nothing over cash in a decade. It argues that recent returns alone say little. VERIFIED text [15]

**CUSUM.** Philips, Yashchin and Stein (2003) monitor fund managers with it. An open implementation documents the settings: good is 0.5, bad is 0, alarm at 6.66, a false alarm every 84 months on average, 41 months to detect a manager who has lost all skill. An ordinary t-test would take 16 years. VERIFIED in the code documentation [16]. I could not open the paper itself.

**Backtests predict poorly.** Across 888 Quantopian strategies, backtest Sharpe explained under 2.5% of out-of-sample results. VERIFIED text [17]. So a cone centred on a good backtest starts in the wrong place.

**Would a cone or CUSUM be honest for our final test?**
- **Cone: yes, as a picture, read once, centred on zero and on the target.** Do not centre it on the development average. That average is a loss, so "inside the cone" would mean "losing as expected" and sound like a pass.
- **CUSUM: no.** It detects a change from good to bad. Our system was never shown to be good, so there is no healthy state to leave. NIST describes it as deviations from an in-control mean. VERIFIED [18]

### 1d. Promote, watch, retire (question 3)

Our rule should use only tests that already exist. It should have two gates, because the firms and platforms whose steps I could read all put a further check between the backtest and the money.

**Gate 1, after development**
- **Advance:** verdict is "Better than luck" and fair share is above zero.
- **Retire:** verdict is "No better than luck" and fair share is zero or below.
- **Watch:** anything else.

**Gate 2, after the final test**, using the same two tests on the final period
- **Promote:** passed Gate 1, and passes the same test again.
- **Retire:** meets the Gate 1 retire test in the final period, whatever its earlier label.
- **Watch:** anything else.

| Factor | Verdict | Fair share | Decision now | Flag |
|---|---|---|---|---|
| Storm | Better than luck | +0.53% | **Advance** | 75% of the gain is from 2008 |
| Trend | Can't tell | -0.16% | **Watch** | Loses without 2008 |
| Crowd | Can't tell | -0.17% | **Watch** | Votes 14% of the time |
| Carry | No better than luck | -0.58% | **Retire** | Largest drag |
| Value | No better than luck | -0.11% | **Retire** | 92% of the gain is from 2008 |

**"Retire" is a recommendation on paper.** The rules are frozen, so carry and value keep voting in the final test. The page must say this next to the word.

**Honest limits.** I wrote this rule after seeing the development results. The thresholds are not new, but the combination is. A factor with a small real effect (Sharpe 0.3) would look worse than its middle fake about 15% of the time over twelve years, so "retire" can be wrong (INFERENCE, normal approximation). The best-year flag is a warning, not a gate. Storm is meant for rare panics, so removing its biggest panic is harsh.

---

## 2. Feature table, best first

Build hours are rough guesses for one developer who knows the code.

| # | Name | What the user sees | Who does this | Inputs, formula, output | File | Rubric line and why | Hours | Test that proves it | Best argument against |
|---|---|---|---|---|---|---|---|---|---|
| 1 | **Sealed envelope** | A table, published before the final test, saying what each result will mean and how often that reading is wrong. | CFM's preset 5% bounds [13]; equivalence bounds set in advance [19] | Existing 95% interval of yearly return. Compare with 0 and with 3.96%. Output: one of three sentences, plus one on the target. | New `src/showwork/envelope.py`; text in `docs/PREREGISTRATION.md` | Backtest quality: shows what the test can and cannot settle | 1.5 | Fixed intervals give the right sentence at each boundary; no-skill simulation says "makes money" about 2.5% of the time | The likely answer is "can't tell", which can sound weak |
| 2 | **Two fans** | A shaded fan for "no skill" and one for "on target", with an empty space where the final line will go. | pyfolio cone [10] | Development swings, bootstrap paths, 2.5% and 97.5% at each week, for drift 0 and 3.96% a year | `envelope.py`, `export.py`, `results.tsx` | Demo: the final line is drawn into a picture fixed earlier | 1.5 | Same seed gives same fan; the file hash is in the freeze | People will read the line crossing the edge mid-way as a signal |
| 3 | **Factor decision card** | Advance, Watch or Retire for each factor, with the reason and what would change it. | Two Sigma gate; BRAIN value-against-limit layout [7] | `verdict`, `fair_share`, yearly gains. Output: label, flag, sentence | `evidence.py`, `report.py`, `factors.tsx` | Factors with reasons: turns five p-values into five decisions | 1.5 | Table test over all verdict and sign combinations | Rule written after seeing development results |
| 4 | **Best-year check** | "75% of Storm's gain came in 2008. Without it, it beats 886 of 999 fakes." | Year-stability audit [7]; Quantopian and pyfolio yearly panels | Yearly sums of the daily gain, for the real factor and each fake | `evidence.py` | Backtest quality: we challenge our only winner | 1 | A made-up factor that earns in one year is flagged | Punishes a factor built for rare events |
| 5 | **Loss post-mortem** | One page on why 2005 to 2016 lost money, with actions. | Google's template [20][21] | Ledger totals, trades by exit reason, fair shares | `report.py` writes the numbers; prose in `docs/POSTMORTEM.md` | Explanation and risk: shows learning from failure | 1 | Parts add up to the loss to the cent | Can turn into excuses or into reasons to retune |
| 6 | **Factor register** | Each factor's owner, data, version, status and history in one file. | MLflow tags and aliases [6]; bank inventories [5] | Static text plus hashes | `docs/FACTORS.md` | Code quality | 0.5 | Every factor in `FACTORS` has an entry | Paperwork for five factors |

---

## 3. Prototype results

Common setup: block bootstrap of development daily returns with the average removed, then a chosen drift added. 4,000 paths of 2,520 days, average block of 10 days. Simulation error is about 1 to 2 percentage points.

### 3a. Sealed envelope and fans. Verdict: BUILD

Our system swings 2.8% a year. The target is 4% a year, so it needs a Sharpe ratio of 1.48.

**What the final test will say, by true skill**

| True Sharpe | "Makes money" | "Loses money" | "Can't tell" | "Target ruled out" |
|---|---|---|---|---|
| -0.21 (development repeats) | 0.5% | 10% | 90% | about 100% |
| 0 (no skill) | 2.5% | 2% | 96% | about 100% |
| 0.5 | 35% | 0% | 65% | 88% |
| 1.0 | 88% | 0% | 12% | 33% |
| 1.48 (on target) | about 100% | 0% | 0.3% | 2% |

**The fans, as total return**

| Year | No skill, middle 95% | On target, low edge |
|---|---|---|
| 1 | -5.3% to +5.6% | -1.2% |
| 3 | -8.9% to +8.8% | +3.0% |
| 5 | -11.3% to +11.3% | +8.0% |
| 10 | -17.0% to +16.2% | +22.9% |

The two fans stop overlapping after about 7.9 years. That makes a clear picture: by the end there is a visible gap between them.

**Rehearsal.** I treated 2011 to 2016 as if it were the sealed period.
- Yearly return -1.03%, likely range -2.80% to +0.76%.
- Reading: "Can't tell whether it makes money. The target is ruled out."
- The whole development period reads the same way: -2.12% to +0.93%.

This is better than today's "Fail". A "Fail" on claim 1 hides the difference between "no edge" and "not enough data".

**What went wrong in testing, and the fix**
- Watching the fan every day: 46% of no-skill paths leave the 95% fan at some point. Even counting only after year one, 32% do. Fix: only the last day counts. The caption must say so.
- If final swings are 1.5 times larger, a fixed fan wrongly excludes no skill 19% of the time. Fix: the fan is a picture. The verdict uses the interval from the final period's own returns.

### 3b. Factor decision card with best-year check. Verdict: BUILD

Fakes beaten out of 999, re-run with yearly detail:

| Factor | All years | Drop each curve's own best year | Drop the real factor's best year for all | 2005 to 2010 | 2011 to 2016 | Gain at 2x cost |
|---|---|---|---|---|---|---|
| Storm | 997 | 959 | 886 | 999 | 639 | +0.97% |
| Trend | 786 | 722 | 544 | 740 | 684 | +0.06% |
| Crowd | 659 | 629 | 391 | 484 | 786 | +0.02% |
| Value | 345 | 389 | 314 | 799 | 125 | +0.83% |
| Carry | 266 | 217 | 194 | 212 | 553 | +0.29% |

- Storm would have been a clear winner at the end of 2010. Over the next six years it was ordinary: +0.06% a year.
- Storm voted on 182 of 3,073 days, in 21 separate spells. In 2005, 2006, 2011, 2012 and 2016 it never voted.
- Storm's gain does not depend on cheap trading. At twice the cost it is almost unchanged.
- The half-period columns split the full-period fakes by year. They are not separate tests of each half.

### 3c. CUSUM alarm. Verdict: DROP

| Alarm level | False alarm in 10 years (true Sharpe 0.5) | Caught in 10 years (true Sharpe 0) |
|---|---|---|
| 6.66 (published) | 66% | 96% |
| 10 | 29% | 80% |
| 14 | 9% | 57% |
| 16 | 5% | 47% |

- At a 5% false-alarm rate it misses half of all useless systems.
- On our development months the published setting alarms in July 2006, February 2014 and January 2016. That repeats what the total already says.
- An independent article found the same trap. A textbook boundary retired a healthy strategy in 31.6% of runs, and 5.3% after calibration. VERIFIED [22]
- A related article shows that serial correlation of 0.3 raises false acceptance from about 4% to 14%. VERIFIED [23]

### 3d. Post-mortem numbers. Verdict: BUILD as a document

| Part | Amount |
|---|---|
| Price moves | -$43,001 |
| Interest earned, before financing markup | +$37,031 |
| **Before costs and financing** | **-$5,970** |
| Trading costs | -$50,244 |
| Financing markup | -$17,470 |
| **Total** | **-$73,683** |

By exit: 35 stopped trades lost $127,526. The other 542 made $53,842. By time held (calendar days): trades of 20 days or less lost $291,795. Trades over 60 days made $174,993. Replaying with zero trading cost gives +1.6% in total, which is also close to nothing. **The splits by exit and by time held do not show that stops or short trades are the fault.** Stopped trades are losers by definition, and winners last longer because the rules hold them.

---

## 4. What to write down before opening the final data (question 2)

Paste this into `docs/PREREGISTRATION.md`, dated, before the freeze.

> **How we will read the final test**
>
> We read it once, on the last day. We will not read the path in between.
>
> The measure is the average yearly return above cash, after costs, and its 95% range from the block bootstrap already in the code (seed, draws and block length in `rules.toml`).
>
> | If the range is | We will say |
> |---|---|
> | all above 0 | "It made money, more than luck explains." |
> | all below 0 | "It lost money, more than luck explains." |
> | across 0 | "We can't tell whether it makes money." |
>
> | And, for the 3.96% a year target | We will say |
> |---|---|
> | the range is all below 3.96% | "The target is ruled out." |
> | the range contains 3.96% | "The target is still possible." |
> | the range is all above 3.96% | "It beat the target." |
>
> **How often this will mislead us**, if swings stay near 2.8% a year: with no skill, we would say "it made money" about 1 time in 40. With a Sharpe ratio of 0.5, we would say "we can't tell" about 2 times in 3.
>
> **Each factor.** Promote: Better than luck in both periods, with a fair share above zero in both. Retire: No better than luck in the final period, with a fair share of zero or below. Watch: anything else. This rule was written after seeing the development results. Labels never change a trade.
>
> **Storm** votes only in panics. We will report how many days it voted. Few votes means little evidence.
>
> **We already know something about these years.** We know there was a market panic in 2020. No setting was chosen because of it.
>
> **What we will not do:** move the start or end date, drop a year, change a threshold, or replace a reading with a kinder one. The best-year check is reported beside the verdict and never replaces it.

Also freeze the pre-registration file itself (see mistake 2).

---

## 5. The post-mortem (question 4)

Google's template has: summary, impact, root causes, trigger, resolution, detection, action items with owners, lessons (went well, went wrong, got lucky) and timeline. It is blameless. VERIFIED [20][21]. I found no public template from a trading firm. A draft for us:

> **Post-mortem: development period, 2005 to 2016**
>
> **Status:** complete. No trading rule was changed because of it.
>
> **Summary.** The system lost 7.4% over twelve years, on top of cash. Before trading costs and financing it lost $5,970 on $1,000,000, which is close to nothing. Costs and financing were $67,713, or 92% of the loss.
>
> **Impact.** Largest fall 10.8%, from November 2005 to December 2016. It never got back to its 2005 high. It stayed inside the 12% pause limit. The target was met in 31 of 144 months.
>
> **Was it bad luck?** We can't rule that out. A system with exactly zero return would do this badly about 1 time in 4. But we found no sign of an edge large enough to pay the bill.
>
> **Main cause.** The five votes together did not predict prices well enough to cover costs. 577 trades cost about $87 each.
>
> **Contributing causes.** Carry was the largest drag by fair share (-0.58% a year). Storm was the only positive one (+0.53%), mostly from 2008. The worst year was 2006 (-5.3%).
>
> **What went well.** No order broke a limit. Both sets of books agreed every day. The loss was predicted in writing before the test.
>
> **What went wrong.** The monthly target assumed swings of about 7.6% a year. Ours were 2.8%. The target was out of reach from the start.
>
> **Where we got lucky.** 2008 fell inside the period. Without it, our only winning factor would not have passed.
>
> **Actions.** Correct the 44% figure. Show Storm's best-year share. Fix the reading rules before the final test. **Not an action:** changing the stop, the costs or the factors.

A firm would add an owner and a due date to each action.

---

## 6. The one feature

**The sealed envelope.** It costs little because `block_bootstrap` already gives the interval. It makes the final test more honest at the only moment that matters, which is before the lock opens. It also gives the demo its strongest line: "We wrote this sentence before we looked."

It must be finished before `showwork freeze`. The freeze hashes every file in `src/showwork`, so adding code later would break the lock.

## 7. Do not build

| Idea | Reason |
|---|---|
| CUSUM or SPRT alarm | No healthy state to monitor, and high false alarms or weak detection |
| Cone centred on the development average | Makes a steady loss look like a pass |
| A daily "inside the cone" light | 46% of no-skill paths trip it |
| Live-against-backtest score (DTW) | We have no live results. Comparing the replay with itself proves nothing |
| BRAIN-style fitness score | Built for stock portfolios, thresholds are not official, and it would add a sixth headline number |
| Information coefficient and signal buckets | Our signals are three-valued votes on nine currencies |
| Bayesian tear sheet | Needs PyMC, outside numpy |
| Experiment-tracking server | Git, the freeze file and the receipt already do this for one project |
| Automatic retirement of a factor | Would change trades and break the promise |

## 8. Mistakes found

1. **The 44% figure is wrong for this system.** `docs/PREREGISTRATION.md` says about 44% of months reach the target with no skill, and about 50% at Sharpe 0.5. Those numbers imply swings near 7.6% a year. Ours are 2.7% to 2.8%. The right figures are 25% (resampling our own months) to 34% (normal curve) with no skill, and about 39% at Sharpe 0.5. `web/src/components/results.tsx` line 497 repeats 44% to visitors. Keep the original prediction and add a dated correction.
2. **The predictions are not locked.** `freeze._inputs` hashes `rules.toml`, the data manifest and `src/showwork/*.py`. It does not hash `docs/PREREGISTRATION.md`. The claims could be edited after the freeze and `check` would pass. Git history would show it, but the lock should too. Add that one path.
3. **"Better than luck" for Storm needs its context.** It is correct under the stated rule. Without the 2008 share it will be read as "Storm works".
4. **"Sharpe ratio near 0.8" is slightly low for claim 1.** That fits a one-sided 5% test over ten years with 80% power. Claim 1 needs the low end of a two-sided 95% range above zero, which needs about 0.89.
5. **Claim 4 could hardly pass.** Half of the months at 0.33% needs a Sharpe ratio near 1.5 at our size. It tests the sizing more than the skill. Say so; do not change it.
6. **A plain "Fail" on claim 1 is ambiguous.** It covers both "loses money" and "can't tell". The envelope fixes the wording without changing the pass rule.

## 9. What I could not verify

- WorldQuant's official limits. I used a paper's table and an unofficial tool.
- The full text of the 2003 CUSUM paper, and the numbers in Man's "Drawdowns" paper.
- Internal retirement rules at any named firm.
- That any firm publishes a reading table before a final test. The idea combines CFM's preset bounds with practice from psychology, so do not call it standard in trading.

## Sources

1. Winton, experiment and observation. VERIFIED https://www.winton.com/news/experiment-and-observation-in-quantitative-investment
2. Quantopian allocation thread. VERIFIED https://quantopian-archive.netlify.app/forum/threads/how-to-get-an-allocation-writing-an-algorithm-for-the-quantopian-investment-management-team
3. Numerai staking. VERIFIED https://docs.numer.ai/numerai-tournament/staking
4. QuantConnect live reconciliation. VERIFIED https://www.quantconnect.com/docs/v2/research-environment/meta-analysis/live-reconciliation.md
5. Federal Reserve SR 26-2 guidance. VERIFIED text https://www.federalreserve.gov/supervisionreg/srletters/SR2602.pdf
6. MLflow model registry. VERIFIED https://mlflow.org/docs/latest/ml/model-registry/ ; stage deprecation SECONDARY https://github.com/mlflow/mlflow/issues/10336
7. AgonAlpha, Tables 2 and 3. VERIFIED text https://arxiv.org/pdf/2608.11250
8. WQ-Brain tool. VERIFIED (unofficial) https://github.com/RussellDash332/WQ-Brain
9. Quantopian contest notebook. VERIFIED https://notebook.community/quantopian/research_public/notebooks/tutorials/5_contest_lesson_11/notebook
10. pyfolio source, `timeseries.py` and `tears.py`. VERIFIED https://github.com/quantopian/pyfolio . The bootstrap cone samples single days independently, so it ignores clustering of calm and wild days.
11. alphalens source, `tears.py`. VERIFIED https://github.com/quantopian/alphalens
12. Numerai scoring. VERIFIED https://docs.numer.ai/numerai-tournament/scoring
13. CFM, "You are in a drawdown". VERIFIED text https://arxiv.org/pdf/1707.01457v2
14. Man Group, "You're Fired". VERIFIED https://www.man.com/insights/youre-fired
15. AQR, Liquid Alt Ragnarok, condensed. VERIFIED text https://www.aqr.com/-/media/AQR/Documents/Insights/Perspectives/Liquid-Alt-Ragnark_condensed.pdf?sc_lang=en
16. CUSUM for active managers, R code. VERIFIED https://rdrr.io/github/kecoli/PCRM/src/R/cusumActMgr.R
17. Wiecki and others, "All That Glitters Is Not Gold". VERIFIED text, mirror copy https://c.mql5.com/forextsd/forum/208/All%20that%20Glitters%20Is%20Not%20Gold%20-%20Comparing%20Backtest%20and%20Out-of-Sample%20Performance%20on%20a%20Large%20Cohort%20o.pdf
18. NIST handbook, CUSUM charts. VERIFIED https://www.itl.nist.gov/div898/handbook/pmc/section3/pmc323.htm
19. Lakens, equivalence testing. VERIFIED https://lakens.github.io/statistical_inferences/09-equivalencetest.html
20. Google SRE, postmortem culture. VERIFIED https://sre.google/sre-book/postmortem-culture/
21. Google SRE, example postmortem. VERIFIED https://sre.google/sre-book/example-postmortem/
22. Win-rate CUSUM study. VERIFIED (practitioner article) https://www.mql5.com/en/articles/24470
23. SPRT gate. VERIFIED (practitioner article) https://www.mql5.com/en/articles/25014
24. Confidence sequences, why repeated looks need wider bounds. Abstract VERIFIED, the link to our case is INFERENCE https://arxiv.org/abs/1810.08240v3
