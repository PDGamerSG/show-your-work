# Currency factors in practice: what firms do, and what ours are really doing

Written 28 December 2026. Labels: **VERIFIED** = I opened the page or file. **SECONDARY** = search extract or abstract only. **INFERENCE** = my reasoning. **MEASURED** = run on our development data (3 January 2005 to 30 December 2016, 3,073 fixings). No result after 2016-12-30 was computed or opened. The repository was not edited.

A basis point (bp) is one hundredth of a percent. "Lift" is the yearly return of the full system minus the return without that factor, without account pauses, as in our report.

## 0. The answer in eight lines

1. **Storm is not a separate opinion. It switches Carry off.** Storm always votes the exact opposite of Carry, so the two cancel. Deleting Storm and silencing Carry on the same days gives an identical account, to $0.00, on all 3,073 days (MEASURED).
2. **That is a real industry design.** UBS sold an index that reversed carry when a volatility score passed 1.6. Campbell said in 2013 that it switches carry off, and at extreme times reverses it. Mesirow uses an on/off risk filter.
3. **It is mostly one event.** 73 of Storm's 99 bp come from one run, 22 September to 27 November 2008.
4. **The published evidence is split.** Two studies find that such filters help. The one that corrected for trying many filters found nothing significant.
5. **"Better than luck" is fragile.** With fakes that still obey Storm's own rule, it beats 988 of 999. After the five-factor correction p is 0.06, which would read "Can't tell".
6. **Our loss is ordinary for this market and period.** Our Sharpe of -0.21 has a standard error near 0.29. A large replication found -0.10 for carry and -0.18 for trend after publication.
7. **There is a real wording bug.** On Storm days, 308 "what would change this" sentences describe a vote the rules cannot produce.
8. **Build one thing:** a record card per factor, with a strip showing when it spoke and what each period earned.

---

## 1. Findings

### 1.1 Volatility filters on carry: the actual rules

| Who | Rule | What happens | Label |
|---|---|---|---|
| **UBS V10 Currency Index**, 2009 | One-month implied volatility of nine currencies against the dollar. Each becomes a score against its own 12-month average and standard deviation. Average the nine, then add a term for the last five days' change. Above **1.6**: reverse. Below **0.6**: back to normal. In between: keep the last state | The whole carry trade flips. A separate cap cuts exposure when index volatility passes 30% | VERIFIED [1] |
| **Campbell & Company**, December 2013 | "Risk aversion indicators" (no formula given) | Carry is switched off, and rarely reversed. Added after the August 2007 carry losses | VERIFIED [2] |
| **Mesirow Intelligent Carry** | On/off risk filter on a top-3 / bottom-3 G10 carry basket | Trade sizes are cut in stress. Mesirow says the results are simulated on backfilled data | SECONDARY [3] |
| **JP Morgan IncomeEM** | Rank by carry divided by volatility; 10% volatility target; leverage at most 300% | Resizes. No switch | VERIFIED [4] |
| **CitiFX Alpha Global Carry**, 2013 | Volatility target, plus a drawdown trigger that scales exposure down | Resizes | VERIFIED [5] |
| **Morgan Stanley G10 Risk Adjusted Carry**, 2014 | 15% volatility target. Weights come from a "proprietary model" | Rule not published | VERIFIED [6] |
| **Deutsche Bank Harvest / DBCR carry leg** | Top 3 against bottom 3 by three-month rate, reviewed quarterly | **No filter** | VERIFIED [7][8] |
| **MSCI Currency Carry** | One-month forward premium, monthly | **No filter found** in the methodology | VERIFIED [9] |

**The nearest relative of Storm is UBS V10.** Both compare current currency volatility with its last year, and both act against carry. Differences: UBS used option prices, a score instead of a ratio, and two thresholds. The gap between 1.6 and 0.6 stops it flipping in and out. Storm has one threshold, and it spoke in 21 runs, several only one or two days long.

**What happened to UBS V10.** From 6 May 2009 to 28 February 2011 UBS reported 3.32% a year, 10.90% volatility and a 17.57% maximum drawdown (VERIFIED [10]). It was first published in May 2009, after the crisis, with levels before that calculated backwards (VERIFIED [11]). In October 2015 UBS paid $19.5 million to settle SEC charges: it had called the index "transparent" and "systematic" while undisclosed hedging trades cut its price by about five percent (VERIFIED [12]). The charge was about disclosure and hedging, not about the filter.

### 1.2 Do the filters work, or is it 2008?

**For**
- Menkhoff, Sarno, Schmeling and Schrimpf: high-interest currencies do badly when currency volatility rises unexpectedly (VERIFIED [13]). This explains returns *in the same month*. It is not a trading filter.
- Cenedese, Sarno and Tsiakas: a carry trade that shuts down after a bad month with high variance raises Sharpe from 0.52 to 0.60 after costs in advanced economies, p = 0.10 (VERIFIED [14], Table 4).
- Mulder and Tims: skipping carry in high-volatility months improves results across nearly all settings (VERIFIED [15]).

**The same papers show how few events carry the result**
- Cenedese et al. write that there is virtually no difference in the early sample. The gap opens in the financial crisis, and the filter acts about **5%** of the time. Storm acts on 5.9% of days. The match is striking.
- Mulder and Tims remove July 2008 onward as a check. The improvement remains, but for the volatility-only rule just the standard deviation or the skewness stays significant (section 3.11.2). They also call that rule very sensitive to its threshold (section 3.5).

**Against**
- Egbers and Swinkels tested many implied-volatility timing rules for 1996 to 2014. Some added up to 2.5% a year. **After allowing for the number of rules tried, none was significant** (VERIFIED abstract [16]).
- An RBS "volatility filter" trading style earned a Sharpe of 0.2 for 1995-2010, against 0.6 for plain carry (VERIFIED in Rosenberg, Figure IV-20 [17]). The book does not define that style next to the table, so treat this as weak evidence.
- Norges Bank's managers say in a footnote that predicting carry with the VIX is "not straightforward" (VERIFIED [18]).

### 1.3 How practitioners judge a factor with few independent events

I found no published firm standard for "minimum number of events". What I found:

- **List the episodes.** Melvin and Shand rank the ten worst carry drawdowns with size, length, dates and each currency's share (VERIFIED [19]). In their developed-market list the worst is 32%, starting 24 July 2007. Within our period they also list drawdowns starting December 2005 (9.9%) and April 2013 (11.1%). This is the format to copy.
- **Name the stress windows in advance.** The open-source pyfolio ships a fixed list, such as "Lehman" and "Aug07" (VERIFIED [20]).
- **Measure concentration.** Lopez de Prado's textbook statistics include a concentration index of positive and negative returns (SECONDARY, through an implementation page [21]).
- **Treat a cluster as one event.** Kolari and Pynnonen: when events share dates, even low correlation causes serious over-rejection (VERIFIED abstract [22]). Nine currencies on one panic day are close to one observation.

### 1.4 What published currency factors earned from 2005 to 2016

**A real fund: PowerShares DB G10 Currency Harvest (ticker DBV).** Total return on net asset value, from its annual filings, all VERIFIED [7][23][24]:

| 2007 | 2008 | 2009 | 2010 | 2011 | 2012 | 2013 | 2014 | 2015 | 2016 |
|---|---|---|---|---|---|---|---|---|---|
| +9.06% | -27.79% | +20.62% | +0.94% | +0.38% | +9.74% | -2.79% | +0.12% | -8.49% | +6.87% |

The 2010 figure came from a search extract of the filing, but it matches the opened year-end values ($23.52 to $23.74). Compounded, that is **+0.5% in ten years**, including interest on Treasury bills. Bills alone added about 6 points in 2007-2009. So the currency part lost money.

| Other evidence | Result | Label |
|---|---|---|
| Hutchinson et al., after publication, after costs | Carry -0.10, time-series momentum -0.18, cross-sectional momentum -0.77, value +0.28 (not significant). Sharpe ratios | VERIFIED [25] |
| Deutsche Bank Currency Returns, back-test 1980-2006 | 4.0% a year, Sharpe 0.77 | VERIFIED [8] |
| Same index, first three live years | +3.6% **in total** | VERIFIED [26] |
| Norges Bank, G10 carry, 1999-2013 | 5.3% a year, Sharpe 0.6, with Lehman losses above 20% | VERIFIED [18] |
| Russell currency indices, November 1999 to March 2015 | Carry 5.15%, value 3.81%, trend 1.62% | SECONDARY [27] |
| Currency managers, HFR | 2011 -3.79%, 2012 +3.04%, 2013 +0.31% | VERIFIED [28] |
| Currency managers, BarclayHedge | Positive every year since 2006 except 2017 | VERIFIED [29] |

The last row cuts against us. Managers report to that index voluntarily, so failed funds can drop out (INFERENCE).

**Is our loss in line? Yes for the system, less so for Carry alone.**
- With 12 years of data the standard error of a Sharpe ratio is about 1/sqrt(12) = 0.29. Our -0.21 therefore fits anything from about -0.8 to +0.4. It fits Hutchinson's results. It does not fit the 0.6 to 0.8 of older back-tests.
- Our Carry alone lost 17.2% over 2007-2016 at far lower volatility than DBV. That is worse than the fund. The likely reason is design. Funds rank currencies against each other. We compare each with the dollar. **From 2009 to 2014 our Carry never once voted sell**, so it was a bet against the dollar (MEASURED).

### 1.5 The other factors in practice

- **Trend.** Deutsche Bank uses the past 12-month spot change, top 3 against bottom 3, monthly (VERIFIED [8]). MSCI uses 12 months, lagged by one (VERIFIED [9]).
- **Value.** Deutsche Bank and MSCI use distance from OECD purchasing power parity (VERIFIED [8][9]). Ours, distance from a five-year average, is nearer to the five-year change in Asness et al. (VERIFIED [30]).
- **Combining.** DBCR and MSCI's mix index simply average three factors (VERIFIED [8][9]).
- **Positioning.** I found no published index that uses CFTC crowding as a voting factor.

---

## 2. Feature table, best first

Hours are rough estimates for one programmer, tests included. None of these changes a trade.

| # | Feature and what the user sees | Who does it | Inputs, formula, output | File | Rubric line and why a judge notices | Hours | Test | Best argument against |
|---|---|---|---|---|---|---|---|---|
| 1 | **Factor record card.** A 48-quarter strip: when the factor spoke and what each quarter earned. A button removes its best quarter | Episode tables in Melvin and Shand [19]; concentration statistics [21] | Daily lift = returns with minus without. Sum by quarter. Remove the best quarter from the real factor **and from each fake**, then rank again | `evidence.py`, `export.py`, `factors.tsx` | Factors, backtest quality. "One quarter made 60 of 99 bp" is seen in seconds | 2.5 | Quarters sum to the published lift; removing a best quarter never raises lift | Removing best periods is a known trick [31]. Doing the same to every fake answers part of it |
| 2 | **Storm's harder exam.** A second line: "Fakes that follow Storm's own rule: 988 of 999" | Our own check. The clustering problem is known [22] | Fake Storm = minus today's Carry x shifted storm flag | `evidence.py`, `report.py` | Backtest quality. We attack our only good result | 1 | Every fake vote is 0 or minus Carry | Chosen after seeing results. Label it "added later"; keep the declared verdict |
| 3 | **Honest wording for Storm.** "Storm silences Carry", and no impossible "what if" sentences | UBS and Campbell describe the same link [1][2] | When changing Carry, recompute Storm as 0 or minus Carry | `explain.py` | Decision reasons, code quality. Fixes a real error | 1 | Every suggested change, replayed, gives the stated call | Couples two factors in the explainer |
| 4 | **Weather table.** Each factor's result in calm, busy and storm days | Rosenberg on volatility regimes [17] | Sum of vote x next return, by volatility ratio: up to 1, 1 to 1.5, above 1.5 | `evidence.py`, `factors.tsx` | Factors. Shows why Carry is dangerous | 1 | Three columns sum to the total | Storm days are one crisis. Print the day counts |
| 5 | **Check against a real fund.** Our Carry beside DBV, year by year | Funds report against an index [7] | Ten published returns and our yearly returns | `report.py`, small cited CSV | Backtest quality. Outside check on data and engine | 1 | CSV matches cited filings; row count is 10 | Different design, fees and leverage. Compare direction, not size |
| 6 | **Who agreed?** Which factors backed each trade, and the result | Two Sigma tests overlap between models (first-round notes) | Votes on the decision day x trade side; group trades | `evidence.py`, `report.py` | Decision system with reasons | 1 | Groups sum to all 577 trades and total profit | Small groups tempt people to pick winners |
| 7 | **After the vote.** Average move 1 to 60 days after a vote, over a band of fakes | alphalens event-study sheet [32] | Mean of vote x forward return; band = 5th to 95th percentile of shifted votes | `evidence.py`, new chart | Factors | 2 | Zero votes give no result; no window crosses the period end | Windows overlap, so counts look larger than they are |

---

## 3. Prototype results (MEASURED)

Scripts are in a temporary folder. They reproduce the report: -7.37% in total, Sharpe -0.21, and fake counts 786, 266, 345, 997 and 659.

### 3.1 Record card: BUILD

| Factor | Speaks on | Separate calls* | Lift a year | Best quarter | Worst quarter | Quarters up / down / no effect | Lift without best quarter | Fakes beaten | Fakes beaten, best quarter removed from all | Fakes beaten, 2008-09 not counted |
|---|---|---|---|---|---|---|---|---|---|---|
| Trend | 100% | 2,049 | +0.44% | 2008 Q4 +0.54 | 2005 Q1 -0.27 | 27 / 21 / 0 | -0.10% | 786 | 676 | 511 |
| Carry | 64% | **27** | +0.16% | 2005 Q3 +0.34 | 2008 Q3 -0.52 | 28 / 20 / 0 | -0.18% | 266 | 246 | 244 |
| Value | 72% | 374 | +0.64% | 2008 Q4 +0.51 | 2007 Q2 -0.38 | 25 / 23 / 0 | +0.13% | 345 | 395 | 169 |
| **Storm** | **4%** | 117 | **+0.99%** | **2008 Q4 +0.60** | 2015 Q3 -0.02 | **9 / 2 / 37** | +0.39% | 997 | 974 | 664 |
| Crowd | 14% | 276 | +0.08% | 2007 Q4 +0.11 | 2013 Q2 -0.09 | 24 / 24 / 0 | -0.03% | 659 | 708 | 696 |

*Unbroken spells of one vote in one currency.

- Storm did nothing measurable in 37 of 48 quarters.
- Carry made only 27 calls in 12 years. New Zealand was one buy vote for all 12.
- Storm still beats 974 of 999 when every curve loses its best quarter. It is not pure 2008. It is also not proven outside 2008.

**Storm by episode**, joining runs 20 fixings or less apart. Lift counts until the next episode begins.

| Episode | Currency votes | Lift, bp a year |
|---|---|---|
| Aug-Sep 2007 | 134 | 1.4 |
| Nov 2007 | 30 | 3.2 |
| **22 Sep 2008 - 3 Feb 2009** | 624 | **89.7** |
| 1 Jun 2010 | 3 | 1.2 |
| Jun-Jul 2013 | 65 | 0.0 |
| Oct-Nov 2014 | 20 | 0.0 |
| Jan-May 2015 | 309 | 3.2 |

**What Storm did in the big run.** With Storm the account rose 6.6%. Without it, it fell 1.8%. With Carry silent, Trend and Value could agree to sell, and seven sell trades made about $60,000. Without Storm there were eight trades, six of them buys, and they lost about $5,000. Storm did not pick those trades. It removed the vote that was blocking them.

### 3.2 Storm's harder exam: BUILD, as an extra line

- The declared fakes move Storm but not Carry. On average only 54% of moved Storm votes still oppose that day's Carry. 15% agree with it, and 30% fall where Carry has no view. The real Storm can never do either (from the earlier log; I did not rerun these shares).
- Rule-keeping fakes: real 98.6 bp, beats **988 of 999**, p = 0.012, times five = **0.06**. I reran this and it matched.
- Without 2008 and 2009: beats 825 of 999 (earlier log, not rerun).
- **The bootstrap range is also too kind.** It uses blocks averaging 10 days, but the main run lasted 49. With 10-day blocks the range is +0.22% to +2.15%. With 60-day blocks it is +0.07% to +2.63%, and the one-sided p moves from 0.043 to 0.090.
- **A simpler check agrees.** I built 400 random-date Storms with the same run lengths, all obeying Storm's rule. Five of them (1.25%) earned 98.6 bp or more.
- **The fake test is slightly too generous for Storm-like factors.** I ran the declared test on those 400 random-date Storms, with 99 fakes each. It passed 7.5% of them at the 5% level (range about 5% to 11%), and 3.0% at the 1% level (about 2% to 5%). The earlier run of 800, which reused one fixed set of 99 shifts, gave 12.1% and 4.3%. The two runs disagree on the size, but both are above the nominal rate at 1%. Neither used the full 999 fakes.

### 3.3 Check against a real fund: CHANGE, keep it to one small table

| | 2007 | 2008 | 2009 | 2010 | 2011 | 2012 | 2013 | 2014 | 2015 | 2016 |
|---|---|---|---|---|---|---|---|---|---|---|
| Our Carry alone | -2.4 | -15.1 | +2.9 | +3.0 | -0.8 | +2.6 | -1.5 | -3.1 | -4.4 | +1.4 |
| DBV fund | +9.1 | -27.8 | +20.6 | +0.9 | +0.4 | +9.7 | -2.8 | +0.1 | -8.5 | +6.9 |

Correlation is 0.88, but 0.66 without 2008. Signs match in 7 of 10 years. It supports the data and engine. It also shows that our Carry is weaker than the fund's. Show both facts.

### 3.4 Also tried

**Weather table: BUILD.** Sum of vote x next-day return, in percent, averaged over nine currencies, before costs:

| Factor | Calm, 1,868 days | Busy, 1,023 days | Storm, 182 days |
|---|---|---|---|
| Trend | -1.7 | -28.8 | +23.4 |
| **Carry** | **+14.7** | +1.8 | **-25.0** |
| Value | +6.9 | +4.6 | -14.8 |
| Storm | 0 | 0 | +25.0 |
| Crowd | -2.6 | +5.3 | -8.7 |

Carry earned 16.5 points in 2,891 ordinary days and gave back 25.0 in 182. This is the clearest table I produced.

**Who agreed: BUILD if time allows.** The five largest groups, and the one that worked:

| Backed by | Trades | Profit | Wins |
|---|---|---|---|
| Trend + Value | 216 | -$35,284 | 38% |
| Trend + Carry | 190 | -$33,029 | 38% |
| Trend + Carry + Value | 51 | -$9,276 | 39% |
| Trend + Value + Crowd | 35 | -$3,505 | 40% |
| Trend + Carry + Crowd | 25 | -$23,259 | 24% |
| **Trend + Value + Storm** | **14** | **+$29,259** | **71%** |

Three factors agreeing did no better than two. Trend and Value agree only 27% of the time when both speak, yet that pair opened the most trades.

**After the vote: DROP for now.** Storm looks superb: +145 bp after 10 days, against a fake band of -48 to +48. But that average is seven episodes, and the carry basket fell over the next 20 days in only four of them. The chart would oversell Storm. The other four factors stay inside their bands at 1, 5, 10, 20 and 60 days when every vote day is counted.

---

## 4. The one feature

**The factor record card, with the quarter strip.**

It answers the question judges will ask about our only winning factor: "Is this just 2008?" It works for all five factors, and it uses numbers we already compute. A person with no finance background can read it: 37 empty boxes, one tall one. It also fits the page's theme, because the button applies the same penalty to the real factor and to its fakes.

Suggested words for Storm: *"Storm spoke on 182 of 3,073 days. One run in autumn 2008 made 73 of its 99 points. Outside 2008 and 2009 we cannot tell it from luck."*

Fix the explanation bug (feature 3) first. It is small, and it is an error.

---

## 5. Do not build

- **Any change to Storm's threshold**, or a second threshold like UBS. The rules are frozen, and we have seen the data.
- **A volatility forecast or regime model.** It needs fitting, and we have about seven episodes.
- **A single factor grade or score.** It hides the event count, which is the point.
- **The after-the-vote chart as a headline.** See 3.4.
- **Per-currency "best factor" tables.** 45 cells of 12-year noise invite cherry-picking. Our Carry's worst currency, the pound, is mainly one spell from September 2007 to March 2009.
- **A concentration index number.** Correct, but nobody new to finance can read it. The strip shows the same thing.
- **Copies of bank index histories.** I found no free licence for DBCR, MSCI or Russell levels. Quote single cited figures only.

---

## 6. Mistakes found in our design, documents or claims

1. **False "what if" sentences (bug).** `nearest_flip` changes one vote at a time, but Storm depends on Carry. Example: 16 August 2007, Swiss franc, votes (1, -1, 0, 1, 0). The page says "If Carry had no view, the call would be BUY." If Carry had no view, Storm would be silent too. The net vote would stay +1, and the answer would still be STAY OUT. This affects 308 of 1,218 suggestions on Storm days, and none on other days. No trade is affected.
2. **"Five factors" overstates independence.** Storm cannot act without Carry. Say "four opinions and one switch", or explain the link.
3. **Storm's reason text is misleading.** It says people rush into safe currencies, which suggests Storm buys them. In the full system it only cancels Carry.
4. **Storm's "Better than luck" needs a caveat** in the report, the page and the one-page summary. See 3.2.
5. **Carry's removal test is not clean.** Removing Carry leaves Storm still voting against it. Removing both together costs 60 bp a year. Removing Carry alone costs 16, and Storm alone 99. Storm's fair share also includes mixes where Storm votes without Carry.
6. **The Menkhoff citation for Storm is too strong.** That paper explains returns in the same month. It does not test a 1.5 filter. Cite it for the idea, and UBS or Mulder and Tims for the filter.
7. **"Carry" differs from the index version.** Published indices rank currencies. Ours votes against the dollar, one side only on 51% of active days. Say so.
8. **Before the final test:** if feature 2 is added, record it in `PREREGISTRATION.md` as a later addition *before* opening 2017 onward, and keep the declared verdict rule.

---

## 7. Five reasons for the one-page summary

**Trend.** Prices can absorb news slowly, so a rising currency may keep rising for months. *For:* Menkhoff et al. found gaps of up to 10% a year between past winners and losers across 48 currencies [33]. *Against:* Hutchinson et al. found a Sharpe of -0.18 after publication [25], and in our test Trend beat 786 of 999 fakes, so we can't tell.

**Carry.** A currency that pays more interest rewards you for holding it, in exchange for the risk of a sudden fall. *For:* Norges Bank's managers report 5.3% a year on G10 carry for 1999-2013 [18]. *Against:* a real carry fund returned about 0.5% in total from 2007 to 2016 [7][23][24], and our Carry beat only 266 of 999 fakes.

**Value.** A currency that has become very cheap after inflation tends to recover slowly. *For:* Menkhoff et al. report a Sharpe near 0.5 for simple real-exchange-rate value [34]. *Against:* after publication it was positive but not significant [25], and ours beat only 345 of 999 fakes.

**Storm.** When currency moves become unusually large, Carry tends to crash, so Storm silences it. *For:* Mulder and Tims found that skipping carry in volatile months improved results in nearly every setting [15]. *Against:* Egbers and Swinkels found no significant gain after counting all the rules they tried [16], and about 91% of our gain came from 2008 and 2009.

**Crowd.** When everyone holds the same bet and some begin to leave, the rest may have to follow. *For:* Brunnermeier, Nagel and Pedersen link currency crashes to the sudden unwinding of carry trades [35]. *Against:* a New York Fed study found that futures positions move with exchange rates in the same week but do not predict the next one [36], and ours beat 659 of 999 fakes.

---

## 8. What I could not find or open

- A published firm rule for the minimum number of events behind a factor.
- Yearly returns for DBCR, MSCI or Russell currency indices for 2005-2016, or the dates on which UBS V10 reversed.
- Any formula for the Campbell or Mesirow filters. Mesirow's PDF links returned a web page.
- Rulebooks from Pareto or Record. The FTSE index built with Record is plain carry on 45 equally weighted pairs, with no volatility filter that I found (VERIFIED [37]). AQR and Man publish research, not index rules.
- Pages that refused access: NBER, S&P, and some Cloudflare-protected sites. I did not work around them.

## 9. Sources

1. UBS V10 prospectus supplement, 2009. https://www.sec.gov/Archives/edgar/data/1114446/000139340109000609/c167020_69544-424b2.htm
2. Campbell profile, The Hedge Fund Journal, December 2013. https://thehedgefundjournal.com/campbell-company/
3. Mesirow Intelligent Carry Factor. https://www.mesirow.com/sites/default/files/PDFs/Currency/Insights/Currency-for-return/Mesirow-Intelligent-Carry-Factor.pdf
4. JP Morgan IncomeEM, Risk.net. https://risk.net/node/1504798
5. CitiFX Alpha Global Carry conditions, 2013. https://www.citibank.com/icg/data/documents/srp/eu/CitiFX%20Alpha/CitiFX_Alpha_Global_Carry_Index_Conditions_Mar2013.pdf
6. Morgan Stanley MSFX manual, 2014. https://www.morganstanley.com/content/dam/msdotcom/en/assets/pdfs/msfx_methodology_06232014.pdf
7. DBV annual report for 2016. https://www.sec.gov/Archives/edgar/data/0001354730/000156459017002934/dbv-10k_20161231.htm
8. Deutsche Bank Currency Returns paper, 2007. https://my.liuc.it/MatSup/2006/F86032/DeutscheBank_CurrencyReturnsIndex_070329.pdf
9. MSCI Currency Factor Indexes methodology, 2019. https://www.msci.com/eqb/methodology/meth_docs/MSCI_Currency_Factor_Indexes_Methodology_Nov2019.pdf
10. UBS V10 marketing document, 2011. https://www.sec.gov/Archives/edgar/data/1114446/000139340111000147/c214725-69561_fwp.htm
11. UBS V10 prospectus, 2010. https://www.sec.gov/Archives/edgar/data/1114446/000119312510242627/dfwp.htm
12. SEC release on UBS, 2015. https://www.sec.gov/newsroom/press-releases/2015-238
13. Menkhoff et al., Carry Trades and Global FX Volatility. https://openaccess.city.ac.uk/id/eprint/3391/1/CTVOL_R3_v4_paper.pdf
14. Cenedese, Sarno and Tsiakas, Foreign Exchange Risk and the Predictability of Carry Trade Returns. https://openaccess.city.ac.uk/id/eprint/13159/1/paper.pdf
15. Mulder and Tims, 2018. https://repub.eur.nl/pub/105278/RePub-105278.pdf
16. Egbers and Swinkels, 2015. https://econpapers.repec.org/RePEc:eee:jbfina:v:59:y:2015:i:c:p:14-26
17. Rosenberg, The Carry Trade, Bloomberg. https://riseofcarry.com/wp-content/uploads/2020/09/The_Carry_Trade_Michael_Rosenberg-1.pdf
18. Norges Bank Investment Management, 2014. https://www.nbim.no/globalassets/documents/dicussion-paper/2014/discussionnote_currency-carry-trade.pdf
19. Melvin and Shand, When Carry Goes Bad. https://www.scu.edu/media/leavey-school-of-business/economics/wcwif/MELVIN--Shand_Carry-Trade.pdf
20. pyfolio stress periods. https://raw.githubusercontent.com/quantopian/pyfolio/master/pyfolio/interesting_periods.py
21. RiskLab AI backtest statistics. https://risklabai-site.vercel.app/blog/backtesting/backtest_statistics
22. Kolari and Pynnonen, 2010. https://ideas.repec.org/a/oup/rfinst/v23y2010i11p3996-4025.html
23. DBV annual report for 2009. https://www.sec.gov/Archives/edgar/data/0001354730/000119312510049955/d10k.htm
24. DBV annual report for 2013. https://www.sec.gov/Archives/edgar/data/0001354730/000119312514080676/d643035d10k.htm
25. Hutchinson et al., 2022. https://repository.adu.ac.ae/bitstreams/4912355c-88d1-434c-a489-e44e6ba6494b/download
26. Euromoney on DBCR. https://www.euromoney.com/article/27bjsncxo5vak9tlbc18l/foreign-exchange/positive-beta-short-and-sweet-in-switzerland
27. Funds Europe, September 2015. https://funds-europe.com/currency-the-smart-money/
28. Euromoney on currency hedge funds. https://www.euromoney.com/article/b12kkvszj428dm/currency-hedge-funds-continue-to-disappoint
29. The Full FX on the Barclay index. https://thefullfx.com/currency-traders-end-year-on-strong-note/
30. Asness, Moskowitz and Pedersen, 2013. https://w4.stern.nyu.edu/facdir/lpederse/papers/ValMomEverywhere.pdf
31. AQR on missing the best days. https://www.aqr.com/Insights/Perspectives/So-What-If-You-Miss-the-Markets-N-Best-Days
32. alphalens tear sheets. https://raw.githubusercontent.com/quantopian/alphalens/master/alphalens/tears.py
33. Menkhoff et al., Currency Momentum Strategies. https://www.bis.org/publications/working-paper-366-currency-momentum-strategies.pdf
34. Menkhoff et al., Currency Value. https://openaccess.city.ac.uk/id/eprint/14851/13/FXVALUE_Rev3_cepr.pdf
35. Brunnermeier, Nagel and Pedersen. https://www.aqr.com/insights/research/working-paper/carry-trades-and-currency-crashes
36. Klitgaard and Weir, New York Fed, 2004. https://www.newyorkfed.org/medialibrary/media/research/epr/04v10n1/0405klitpdf.pdf
37. FTSE Currency FRB ground rules. https://www.lseg.com/content/dam/ftse-russell/en_us/documents/ground-rules/ftse-currency-frb-index-series-ground-rules.pdf
