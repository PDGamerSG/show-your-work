# Which five factors, and what the papers really say
Written 27 Dec 2026. Labels: VERIFIED = I opened the source. SECONDARY = abstract, listing page or search extract only. INFERENCE = my reasoning. DEV CHECK = my own calculation on data ending 31 Dec 2019.

## 0. Answer
- Universe: **B, liquid US-listed ETFs**: SPY, EFA, IEF, TLT, GLD, DBC, UUP. One product (ETFs), one market (US exchanges).
- Five factors: **Trend, Carry, Value (5-year reversal), Variance risk premium, Credit stress.** Volatility scaling is position sizing, not a factor.
- Bonus factor: **Payday Pressure** (month-end cash needs, timed by the US settlement rule).
- Combine with equal weights. Use fixed parameters from papers. Decide monthly.
- Use data to 31 Dec 2019 for development. Keep 2020 onward locked. My own checks below never touched data after 2019.
- Honest expectation: Trend and Carry are the best supported. Value and Variance premium are weak after publication. Credit stress as a directional signal has the thinnest support. I would be surprised if all five help.

## 1. Why B and not A or C
| Universe | For | Against | Verdict |
|---|---|---|---|
| A. G10 forex | No visible rival uses it; long free history | Core strategies stopped working: average Sharpe +0.39 in sample to -0.32 out of sample across 252 variants (Hutchinson et al. 2022, VERIFIED) [1]. Developed-country momentum is close to nil after costs (Menkhoff et al., VERIFIED) [2]. The RBI says residents may trade forex only with authorised persons and for permitted purposes (SECONDARY) [3] | Reject as main universe; keep the dollar as one asset |
| B. US ETFs | Stocks, bonds, gold, commodities, dollar: real breadth, and carry and value mean different things in each. Free data | Short ETF history (DBC and UUP start in 2006-07: SECONDARY, confirm on download). Few assets, so few independent bets. SPY rivals exist | **Choose** |
| C. NSE | Local story. Momentum factor of about 19-22% a year reported by IIMA (SECONDARY) [4] | That figure is a long-short stock factor, not an index rule. Another NSE-hosted paper finds no reward for medium or long-term momentum after costs (SECONDARY) [5]. Delivery STT 0.1%; futures STT rose to 0.05% on 1 Apr 2026 (SECONDARY) [6]. Four rivals already use NSE | Reject |

## 2. Evidence table
Sharpe = annual Sharpe ratio.

### 2.1 Factors across asset classes (Universe B, and the source for A)
| Factor | Original result | After publication or out of sample | Costs and crash risk | Verdict |
|---|---|---|---|---|
| **Trend** | Moskowitz, Ooi, Pedersen 2012: 58 futures, 1985-2009. All 58 positive, 52 significant, diversified Sharpe above 1 (VERIFIED) [7] | Hurst et al., 1880-2016: Sharpe 0.76 net of costs and 2/20 fees, but **0.41 in 2010-16**; gross return fell from 27.4% a year in the 1970s to 7.6% (VERIFIED, Exhibit 1) [8]. A 24-futures study gives long-term trend Sharpe 0.70 and short-term 0.37 for 2010-mid 2025 in its appendix, but 0.39 and 0.20 in its main table (VERIFIED) [9] | Survives costs in futures. Worst drawdown about 25% (VERIFIED) [8]. SG Trend index fell about 20% from May 2024 to May 2025 (SECONDARY) [10] | **Use** |
| Trend, the critics | Huang et al. 2020: 47 of 55 assets have t below 1.65; pooled t of 4.34 is under bootstrap critical values; a rule using only the sign of the historical mean does about as well (SECONDARY; both full-text links returned 403) [11] | Kim, Tse, Wald 2016: monthly alpha 1.27% with volatility scaling, 0.41% without (SECONDARY) [12]. Goyal and Jegadeesh 2018: much of the gap to cross-sectional momentum is a net long position (SECONDARY) [13] | n/a | Forces two baselines: always-long volatility-scaled, and sign of historical mean |
| **Cross-sectional momentum** | Asness et al. 2013: non-stock asset classes Sharpe 0.62-0.63; correlation with value -0.40 to -0.49 (VERIFIED) [14] | Century study: about 23% weaker out of sample. Post-sample Sharpe: equity indices 0.55, commodities 0.19, bonds 0.19, currencies 0.08 (VERIFIED) [15] | Momentum crashes at rebounds (general knowledge, not checked) | Drop: overlaps with Trend |
| **Carry** | Koijen et al. 2018: average 0.8 per asset class, 1.2 diversified. Timing version 0.9 (VERIFIED) [16] | Post-sample Sharpe: bonds 0.37 (was 1.26), equity indices 0.16, commodities 0.58, currencies 0.51, all combined 0.73 (VERIFIED) [15]. Disagrees with [1], which finds FX carry at -0.10 out of sample | Low turnover, survives costs (VERIFIED, Table 9) [16]. FX carry skew -0.68. Worst spells include Aug 2008-Feb 2009 (VERIFIED) [16]. Carry unwinds when funding dries up (SECONDARY) [17] | **Use** |
| **Value / 5-year reversal** | Asness et al.: Sharpe 0.50-0.55 in non-stock classes; bonds only 0.07-0.18 on 5-year yield change (VERIFIED) [14] | **49% decline out of sample.** Post-sample: commodities 0.44, currencies 0.69, equity indices 0.07, bonds 0.08 (VERIFIED) [15]. Best of the four FX strategies out of sample, 0.28 net, not significant (VERIFIED) [1] | Slow, so cheap. Loses for years in strong trends | **Use**, as the diversifier against Trend. Expect little in SPY and bonds |
| **Volatility-managed exposure** | Moreira and Muir 2017: scale by inverse of last month's variance (SECONDARY) [18] | Cederburg et al. 2020: 53 of 103 improve and 50 worsen; real-time combination has a lower investor utility in 72 of 103. For the market: 0.42 against 0.46 unmanaged (VERIFIED) [19] | Harvey et al. 2018: US equity Sharpe 0.40 to 0.48-0.51; negligible for bonds, currencies and commodities; fewer extreme losses in all (VERIFIED) [20] | **Sizing only.** Claim tail control, not extra return |
| **Variance risk premium** | Bollerslev and co-authors: predictability of market returns strongest at 2-4 months, also in five other countries (VERIFIED) [21] | 3-month predictability weakens after the 2008 crisis (SECONDARY) [22]. Broad re-test: over a third of newer equity predictors lost even in-sample significance and half of the rest fail out of sample (SECONDARY) [23]. I could not find its verdict on this variable | Only for equities. Goes negative in crashes, which is the point | **Use for SPY and EFA** |
| **Credit / funding stress** | Lopez-Salido et al.: overheated credit precedes weaker activity (SECONDARY) [24]. Gilchrist-Zakrajsek: excess bond premium tracks risk-bearing capacity (SECONDARY) [25] | These are about the economy, not trading returns. **I found no opened paper showing that a 3-month change in Baa spread times equities out of sample** | Overlaps with Trend in crises. A high level can mean high future returns, so the sign is debatable | **Use, and label it the least proven** |
| **Dollar strength** | Avdjiev et al. 2019: stronger dollar goes with wider funding gaps and less dollar lending (SECONDARY) [26] | Contemporaneous, not a forecast | n/a | Drop. UUP carries it |
| **Short-term reversal** | Nagel 2012: payoff to supplying liquidity, larger when VIX is high (SECONDARY) [27] | A single-stock effect. No ETF evidence found | High turnover | Drop |
| **Macro surprise / macro momentum** | Brooks 2017, white paper back to 1970 (SECONDARY, sells the strategy) [28] | No independent test found | Data revisions create look-ahead unless vintage data are used | Drop |
| **Policy uncertainty / news** | Brogaard and Detzel 2015: the index forecasts higher market returns (SECONDARY) [29] | Daily out-of-sample evidence not found | n/a | Drop: a rival uses it |
| **Positioning (CFTC)** | Kang et al. 2020: two parts with opposite signs (SECONDARY) [30] | Sanders et al. 2009: positions follow prices, little forecasting power (SECONDARY) [31] | Tuesday data, published Friday | Drop |
| **Pre-FOMC drift** | Lucca and Moench, 1994-2011 (SECONDARY) | **Essentially gone after 2015** (SECONDARY) [32] | n/a | Drop |
| **Turn of month** | McConnell and Xu 2008; Etula et al. 2020 | One 2025 paper says it vanished after 2001 (abstract, SECONDARY) [33]. See section 4 | n/a | Bonus factor |

General haircut: McLean and Pontiff report returns 26% lower out of sample and 58% lower after publication for stock anomalies, as restated in [15] (VERIFIED there). The century study finds little sign of arbitrage decay in these multi-asset factors and blames overfitting instead (VERIFIED) [15].

### 2.2 Forex in detail (Hutchinson et al., net of costs, VERIFIED [1])
| | In-sample Sharpe | Out-of-sample Sharpe |
|---|---|---|
| Carry | 0.44 | -0.10 |
| Cross-sectional momentum | 0.23 | **-0.77** |
| Time-series momentum | 0.43 | -0.18 |
| Value | 0.45 | 0.28 (not significant) |

Data run from January 1980 to April 2020; the split date varies by strategy. In developed countries, 1-month momentum earned 0.79% a year after full quoted spreads, t = 0.44 (VERIFIED, Table A.13) [2]. The authors say quoted spreads overstate real costs.

### 2.3 India in detail
I found no opened, post-2015, after-cost test of any of these factors on the Nifty index. India VIX evidence is about same-day co-movement, not forecasting (SECONDARY). I could not open the NSE-hosted momentum paper (timed out). Treat India as unproven rather than disproven.

## 3. The five factors: exact rules
Common rules: `t` = month-end decision day. Use only data published by the close of `t`. Trade the next session. Each vote is between -1 and +1, or ABSTAIN. "Expanding mean" uses only values up to `t`, with at least 36 monthly values; before that, abstain. P = dividend-adjusted price for returns, unadjusted price for Value.

**F1 Trend, all seven ETFs.** "What has been rising tends to keep rising for a while."
- `T = [sign(r21 - cash21) + sign(r63 - cash63) + sign(r252 - cash252)] / 3`
- Windows are the 1, 3 and 12 months of Hurst et al., equally weighted [8]. Cash = FRED DTB3. No publication lag for prices.
- Reason: people and institutions react slowly to news, then herd.

**F2 Carry, SPY, EFA, IEF, TLT, UUP.** "Own what pays you more than usual to hold it."
- `C = sign(c_t - expanding mean of c)`: the timing rule with a historical-mean reference point in Koijen et al. [16].
- IEF: `c = DGS10 - DTB3`. TLT: `c = DGS30 - DTB3`. Roll-down is left out, so this is a simplification.
- SPY, EFA: `c = (last 12 months of distributions / price) - DTB3`. The paper uses futures-implied expected dividends (Sharpe 0.91); trailing dividend yield gave 0.36 (VERIFIED) [16]. Say so.
- UUP: `c = US 3-month rate - weighted foreign 3-month rate` (dollar-index weights: check on ICE's page). FRED OECD monthly series, lagged two months. **Euro and UK series stop at January 2026 (checked today)**, so abstain when any input is over 120 days old.
- GLD, DBC: abstain. True commodity carry needs futures curves.
- Lag: use FRED values dated `t-1` or earlier.

**F3 Value, all seven.** "What has become very cheap against its own five-year past tends to recover."
- SPY, EFA, GLD, DBC: `v = ln(mean price from 5.5 to 4.5 years ago / price now)`, the Asness et al. commodity definition [14] (trading days t-1386 to t-1134).
- IEF, TLT: `v = yield now - mean yield from 5.5 to 4.5 years ago` (DGS10, DGS30).
- UUP: `v = -ln(RTWEXBGS now / RTWEXBGS 60 months ago)`, lagged two months.
- `V = sign(v - expanding mean of v)`. **My adaptation:** the paper ranks assets within a class; with one or two assets per class I compare each with its own past. Without this step SPY would be a permanent sell. Disclose it.
- FRED yields go back to 1962 and 1977, so the bond part has full history. GLD, DBC and UUP will abstain for about 8.5 years after launch.

**F4 Variance risk premium, SPY and EFA.** "When investors overpay for insurance, those who hold risk are paid well."
- `VRP = VIX^2 / 12 - 10000 * (sum of the last 22 squared daily SPY log returns)`
- `R = +1 if VRP > expanding median; -1 if VRP < 0; else 0`
- The papers use 5-minute data for realised variance; daily data is noisier. The three-way split is my design choice.
- FRED VIXCLS from 1990. Use value at `t-1` if deciding before the evening update.

**F5 Credit stress, SPY, EFA, DBC (risk side); IEF, UUP (safe side).** "When lenders demand more for risk, stand back from risky assets."
- `d = BAA10Y(t-1) - BAA10Y(t-64)`. Risk side: `S = -sign(d)`. Safe side: `S = +sign(d)`. GLD, TLT abstain.
- The 3-month window matches the middle Trend window. It is **not** taken from a credit paper.
- **Do not use the ICE high-yield spread.** FRED has kept only 3 years of it since April 2026 (VERIFIED [34]; my download starts 26 Dec 2023). BAA10Y starts in 1986.

Expected overlap (INFERENCE): Trend and Value negative, about -0.4 to -0.5 as in [14]. Trend and Credit stress positive in crises. Publish the vote correlation matrix. If a pair exceeds 0.5 in development data, report it; do not swap factors.

Factor coverage
| | SPY | EFA | IEF | TLT | GLD | DBC | UUP |
|---|---|---|---|---|---|---|---|
| Trend | x | x | x | x | x | x | x |
| Carry | x | x | x | x | | | x |
| Value | x | x | x | x | x | x | x |
| Variance premium | x | x | | | | | |
| Credit stress | x | x | x | | | x | x |

## 4. Six original factors, and the pick
Scores out of 5.
| Idea | Reason | Novelty | Plausible | Data | Story |
|---|---|---|---|---|---|
| **1. Payday Pressure** (month-end cash, settlement-aware) | Pension and other funds must sell before paying out | 4 | 5 | 5 | 5 |
| 2. School-calendar attention | Bad news is absorbed slowly when parents are away; returns 0.6-1% lower in the month after school holidays, 47 countries (SECONDARY) [35] | 5 | 3 | 4 | 5 |
| 3. Treasury auction cycle | Dealers push prices down before absorbing new bonds [36] | 4 | 5 | 5 | 4 |
| 4. Tax-day cash drain (Treasury's account at the Fed) | A fuller government account leaves banks with less cash and lifts repo rates (SECONDARY) [37]; no stock-return test found | 4 | 3 | 4 | 4 |
| 5. Commercial-paper funding gap (DCPN3M - DTB3) | Banks' short-term funding cost shows stress early | 2 | 4 | 5 | 2 |
| 6. Geomagnetic storms | Mood (Atlanta Fed working paper, SECONDARY) [38] | 5 | 1 | 4 | 4 |

### What I checked (three ideas, development data only; disclose all three)
- **Auctions: rejected.** 10- and 30-year auctions, 10-year yield, 5 days after. 2005-14: -1.98 bp, t = -2.0. **2015-19: +0.11 bp, t = 0.1.** The New York Fed reaches the same view: the effect weakens markedly in 2015-2024 (VERIFIED) [39].
- **School holidays: right sign, faded.** 21 days after US summer and winter breaks against other days. 1927-89: -0.74%, t = -1.5. 1990-2019: -0.69%, t = -1.3. 2007-19: -0.17%, t = -0.2. Only two events a year. Dates were approximated by rule, not from real school calendars.
- **Payday Pressure: strongest.** US market excess return, Fama-French daily data, against the average day:

| Period | T-8 to T-4 | T-3 to T+3 |
|---|---|---|
| 1995-2004 | -0.38%, t = -1.8 | +0.35%, t = 1.2 |
| 2005-2019 | -0.39%, t = -1.9, placebo p = 0.009 | +0.39%, t = 1.9, placebo p = 0.014 |
| 2014-2019 | -0.35%, t = -1.3 | **+0.13%, t = 0.5** |

T = last trading day of the month. Placebo = 2,000 draws of fake month-ends. 1995-2013 is the paper's own sample, so only 2014-2019 is new evidence, and there the rebound is weak.

### The pick: Payday Pressure
- **Source:** Etula, Rinne, Suominen and Vaittinen, "Dash for Cash", Review of Financial Studies 2020, open access (VERIFIED) [40]. Pension money must be in accounts on the morning of the last day, so under three-day settlement funds had to sell by T-4. In 2003-2013 the rebound days made up 73% of the US market's excess return. When 13 European countries moved from three-day to two-day settlement in October 2014, the pattern shifted as predicted (t = -3.7).
- **What is new here:** the window moves with the law instead of being fixed. The US went to two-day settlement in September 2017 (month from [40], VERIFIED) and one-day on 28 May 2024 (VERIFIED) [41]. A curve-fitted calendar effect would not move with settlement law.
- **Rule, SPY and EFA:** `s` = settlement days (3, then 2 from 5 Sep 2017, then 1 from 28 May 2024). Last selling day `D = T - (s + 1)`.
  - `P = -1` on the five sessions ending at D. `P = +1` from D+1 to T+3. Otherwise 0.
  - The exchange calendar is known in advance, so there is no look-ahead. Compute each signal the session before.
  - The exact 5 Sep 2017 date is from my search query, not an opened page. Confirm on sec.gov.
- **Story for an education company:** teachers' pensions are part of this flow. California's teachers' fund pays by direct deposit at the start of most months (VERIFIED) [42]. "Before retired teachers get paid, their fund has to find the cash. I follow that cash." Do not claim that teachers' funds cause the effect.
- **Against it:** Han, Han and Tian (2025) say the turn-of-month effect has vanished since 2001 as trading got cheaper (SECONDARY) [33]. It needs about 12 round trips a year. My 2014-19 result is weak.
- **Honest odds (my judgement):** about 60% that it adds anything after costs in 2020-2026, where a coin flip gives 50%. About 15-20% that it is statistically significant, because about 84 months is a small sample. About 10-15% that the shift to one-day settlement is clearly visible, with only about 31 months since May 2024.
- Report it separately. It must not change the five-factor result.

## 5. Combining the factors
**Evidence for equal weights**
- DeMiguel, Garlappi, Uppal 2009: none of 14 optimised models beat equal weighting consistently across seven datasets. About 3,000 months of data are needed for 25 assets (SECONDARY) [43]. This project has roughly 160 development months.
- Rapach, Strauss, Zhou 2010: averaging many weak forecasts beats most single forecasts out of sample (SECONDARY) [44].
- Century study: the four-factor mix has Sharpe 1.46 against 0.60 for the average single factor spread across assets (VERIFIED) [15]. Diversification does the work.
- Factor timing shows modest predictability that probably does not cover costs (SECONDARY) [45].

**Evidence against:** DeMiguel et al. 2024 find optimised multifactor volatility-managed portfolios do beat fixed ones after costs, because trades net out (SECONDARY) [46]. That needs many stocks and long samples. Equal weights also hand a useless factor the same say as a good one.

**Decision rule (fix it before testing)**
1. `score = average of the votes that did not abstain`. At least two active votes needed.
2. `score >= +1/3: BUY`. `score <= -1/3: SELL` (short, or exit if long-only). Otherwise STAY OUT.
3. The 1/3 threshold is my choice, not from a paper. It means the net agreement is at least one vote in three. Show 0.2 and 0.5 as sensitivity rows and do not switch.
4. Size: `weight = score * 10% / annual volatility / number of ETFs with a position`, with volatility from squared returns weighted at a 60-day centre of mass, as in [7]. Then scale the book to 10% yearly volatility, as in [8]. Cap gross exposure at 150%.
5. Monthly decisions, matching the papers. Stops and loss limits checked daily.
6. Costs (assumptions, not sourced): 5 bp per side, 1% a year to borrow shorts. Repeat at 2x and 4x.

## BUILD THIS
| # | What | Rule | Proof | Hours | Why a judge cares |
|---|---|---|---|---|---|
| 1 | Five factors with fixed paper parameters and an abstain state | Section 3 | Recompute any vote after deleting all later data; it must not change | 3 | Factors, 25 points |
| 2 | Equal-weight vote with written reasons | Section 5 | Votes sum to the stored score for every trade | 1 | BUY / SELL / STAY OUT with reasons |
| 3 | Four hard baselines | Always-long volatility-scaled; sign of historical mean; 60/40; SPY | Same costs, same dates | 1 | Answers the strongest published criticism of trend |
| 4 | Did each factor help? | Remove one; use one alone; **placebo: 1,000 block-shuffled versions of each vote** | Percentile of the real factor among placebos | 2 | No visible rival tests against placebos |
| 5 | Data freshness guard | Lags in section 3; abstain if stale | Euro and UK rate series ending January 2026 trigger it | 0.5 | Real bug, real defence; good live demo |
| 6 | "Paper against mine" table | Published Sharpe, post-publication Sharpe, my development and locked results | Generated from the results file | 0.5 | Shows honesty in one picture |
| 7 | Payday Pressure | Section 4 | Placebo month-ends; old window against the correct window after 28 May 2024 | 1.5 | Bonus with a clear story |
| 8 | Volatility sizing on/off | Section 5 | Compare worst month and drawdown, not only return | 0.5 | Risk, 15 points |

About 10 hours. If time runs short, cut 7 first, then 8.

## DO NOT BUILD
- G10 forex strategy: failed after publication.
- Optimised or machine-learned weights: too few months.
- ICE high-yield spread from FRED: only three years left.
- Cross-sectional momentum as a sixth factor: duplicates Trend.
- Treasury auction, pre-FOMC, CFTC, policy-news or macro-surprise factors.
- Volatility targeting sold as a source of return.
- Weekly or daily signal trading: the papers are monthly and costs rise.
- Any change to rules after opening the 2020+ data.

## What I could not confirm
- Full text of Huang et al., Kim et al., Goyal and Jegadeesh, Moreira and Muir, DeMiguel et al. 2009, Rapach et al., Fang et al. and Han et al.
- Any published test of these exact five rules on these seven ETFs. None found. The combination is mine.
- ETF launch dates, dollar-index weights and real ETF spreads.

## Sources
1. https://repository.adu.ac.ae/bitstreams/4912355c-88d1-434c-a489-e44e6ba6494b/download
2. https://www.bis.org/publications/working-paper-366-currency-momentum-strategies.pdf
3. https://www.rbi.org.in/scripts/BS_PressReleaseDisplay.aspx?prid=61646
4. https://www.iima.ac.in/publication/four-factor-model-indian-equities-market
5. https://nsearchives.nseindia.com/research/content/RP_2_Feb2012.pdf
6. https://nsearchives.nseindia.com/content/circulars/FATAX73524.pdf
7. https://fairmodel.econ.yale.edu/ec439/jpde.pdf
8. https://fairmodel.econ.yale.edu/ec439/hurst.pdf
9. https://arxiv.org/html/2507.15876v1
10. https://www.cambridgeassociates.com/?p=48375
11. https://econpapers.repec.org/RePEc:eee:jfinec:v:135:y:2020:i:3:p:774-794 and https://alphaarchitect.com/an-empirical-challenge-for-trend-following/
12. https://quantpedia.com/deconstructing-the-time-series-momentum-strategy/
13. https://econpapers.repec.org/RePEc:oup:rfinst:v:31:y:2018:i:5:p:1784-1824.
14. https://w4.stern.nyu.edu/facdir/lpederse/papers/ValMomEverywhere.pdf
15. https://www.aqr.com/-/media/AQR/Documents/Journal-Articles/JOIM_How-Do-Factor-Premia-Vary-Over-Time.pdf?sc_lang=en
16. https://research-api.cbs.dk/ws/files/57294842/lasse_heje_pedersen_et_al_carry_acceptedmanuscript.pdf
17. https://www.nber.org/papers/w14473
18. https://www.nber.org/papers/w22208.pdf
19. https://www.lehigh.edu/~xuy219/research/COWY.pdf
20. https://people.duke.edu/~charvey/Research/Published_Papers/P135_The_impact_of.pdf
21. https://www.federalreserve.gov/Pubs/feds/2011/201152/201152pap.pdf
22. https://repec.econ.au.dk/repec/creates/rp/18/rp18_10.pdf (matched from a search list; confirm before citing)
23. https://academic.oup.com/rfs/article/37/11/3490/7749383
24. https://www.nber.org/papers/w21879
25. https://www.nber.org/papers/w17021.pdf
26. https://www.aeaweb.org/doi/10.1257/aeri.20180322
27. https://www.nber.org/papers/w17653.pdf
28. https://www.aqr.com/insights/research/white-papers/a-half-century-of-macro-momentum
29. https://econpapers.repec.org/RePEc:inm:ormnsc:v:61:y:2015:i:1:p:3-18
30. https://econpapers.repec.org/RePEc:bla:jfinan:v:75:y:2020:i:1:p:377-417
31. https://ageconsearch.umn.edu/record/54547/files/JARE_Aug09__04R_pp276-296.pdf
32. https://ideas.repec.org/a/eee/finlet/v40y2021ics1544612320315956.html
33. https://ideas.repec.org/a/eee/finlet/v71y2025ics1544612324014909.html
34. https://fred.stlouisfed.org/series/BAMLH0A0HYM2
35. https://repub.eur.nl/pub/105173
36. https://www.fmg.ac.uk/sites/default/files/publications/DP684.pdf
37. https://www.federalreserve.gov/econres/ifdp/files/ifdp1289.pdf
38. https://www.atlantafed.org/research/publications/wp/2003/05
39. https://www.newyorkfed.org/medialibrary/media/research/staff_reports/sr1188.pdf
40. https://acris.aalto.fi/ws/portalfiles/portal/40965155/hhz054.pdf
41. https://www.sec.gov/news/press-release/2024-62
42. https://www.calstrs.com/pay-dates
43. https://econpapers.repec.org/RePEc:oup:rfinst:v:22:y:2009:i:5:p:1915-1953
44. https://ideas.repec.org/a/oup/rfinst/v23y2010i2p821-862.html
45. https://papers.ssrn.com/abstract=3400998
46. https://lbsresearch.london.edu/id/eprint/3716

Data used in DEV CHECKs: FRED DGS10; Treasury auction API (api.fiscaldata.treasury.gov); Ken French daily factors (mba.tuck.dartmouth.edu). Scripts: auc_dev.py, school_dev.py, me_dev.py, me_dev2.py in a temporary folder.
