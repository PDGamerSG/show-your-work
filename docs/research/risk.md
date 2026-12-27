# Risk, sizing, exits, targets, costs, execution

Labels: VERIFIED = I opened the source. SECONDARY = abstract, snippet or second-hand. INFERENCE = my judgement. MY SIM = my own Monte Carlo on made-up returns, not market data. Scripts: `a throwaway simulation script` and `c.py`.

Assumption: no product was named to me. The main rule set is for G10 forex pairs against USD, daily data, because COMMON.md says no visible rival uses it. Column 2 in section 8 converts it to one index ETF or a NIFTY future.

## 0. What matters most
1. A stop is a trigger, not a maximum loss. Publish three numbers per trade: planned, 1-in-100 stopped loss, and stress loss.
2. Volatility targeting is a risk-stability tool. Do not claim it adds return outside equities and momentum.
3. A permanent drawdown halt ruins backtests. At 8% volatility and a true Sharpe of 0.5, a permanent 12% halt ended trading in 87% of 10-year paths (MY SIM).
4. A target of +0.33% a month is about a coin flip even with a real edge (50%), and 44% with no edge at all. Hitting it proves nothing.
5. Retail forex financing (about 1% a year of notional) can cost more than spreads.

## 1. Position sizing

### Formulas
| Method | Rule | Main failure |
|---|---|---|
| Fixed fractional | units = (r x Equity) / (k x ATR x value per unit) | Assumes the stop fills at its price; ignores correlation |
| Volatility target | w = sigma_target / sigma_hat(t-1) | Late to jumps; buys more in calm periods that precede shocks; turnover |
| Variance target | w = c / sigma_hat^2 | Same, with larger swings and leverage |
| Risk parity (naive) | w_i proportional to 1/sigma_i | Ignores correlation; needs leverage |
| Risk parity (equal contribution) | w_i (Sigma w)_i equal for all i | Correlation jump forces selling of everything |
| Kelly, one asset | f* = mu / sigma^2; volatility at full Kelly = Sharpe | Very sensitive to mu, which is the least known input |
| Fractional Kelly | f = lambda x f* | Still wrong if mu is wrong or negative |
| Correlation-aware cap | scale = min(1, target / sqrt(w' Sigma_stress w)) | Depends on the stress correlation chosen |

(Formulas are standard; INFERENCE where not tied to a source below.)

### Evidence for
- Moreira and Muir scale each month by c / RV^2 of the previous month. The market version had an annual alpha of 4.86%, beta 0.6, appraisal ratio 0.34 in the April 2016 draft; the FX carry factor's appraisal ratio was 0.44. They set c with full-sample data, and say it does not change the Sharpe ratio. VERIFIED: https://conference.nber.org/conf_papers/f88104/f88104.pdf
- Harvey et al. use r_scaled = r x sigma_target / sigma(t-2) x k, target 10%, exponentially weighted volatility (20-day half-life in most exhibits). US equities 1927-2017: Sharpe 0.40 unscaled, 0.48 to 0.51 scaled. Across 50 futures and forwards plus credit, Sharpe improves slightly for equities and credit and is similar elsewhere; volatility of volatility and left tail improve for almost all assets. Scaling volatility trades less than scaling variance. VERIFIED: https://people.duke.edu/~charvey/Research/Published_Papers/P135_The_impact_of.pdf
- So for forex: expect steadier risk, not a better Sharpe. INFERENCE from the above.

### Evidence against
- Cederburg et al., 103 equity strategies: scaled versions had the higher Sharpe in 53 and the lower in 50; only 8 differences significantly favoured scaling, mostly momentum. The real-time combination had lower certainty-equivalent return in 72 of 103. VERIFIED: https://www.lehigh.edu/~xuy219/research/COWY.pdf
- Bongaerts, Kang and van Dijk: conventional targeting did not consistently help, over- and undershoots its target, and raised maximum drawdown in the UK, Canada, Australia and Hong Kong. Reacting only in extreme volatility states cut turnover from 2.1 to 1.4. VERIFIED (CFA Institute summary, not the paper): https://rpc.cfainstitute.org/research/financial-analysts-journal/2020/conditional-volatility-targeting
- Barroso and Detzel are cited as finding that the gains do not survive trading costs. SECONDARY: https://lbsresearch.london.edu/id/eprint/3716/1/The%20Journal%20of%20Finance%20-%202024%20-%20DeMIGUEL%20-%20A%20Multifactor%20Perspective%20on%20Volatility%E2%80%90Managed%20Portfolios.pdf
- Risk parity: an ECB model fund at an 8% target went from up to 2x leverage to selling assets worth nearly 225% of capital in March 2020, as volatility and correlations rose together. The ECB says the real contribution to the fall is hard to measure. VERIFIED: https://www.ecb.europa.eu/pub/financial-stability/fsr/focus/2020/html/ecb.fsrbox202005_02~f6616db9be.en.html

### Kelly
- Errors in means matter about 20:2:1 against errors in variances and covariances. Twice Kelly gives zero growth above the risk-free rate. Blackjack example: half Kelly has 0.75 of full growth and a 0.89 chance of doubling before halving. VERIFIED: https://www.stat.berkeley.edu/~aldous/157/Papers/Good_Bad_Kelly.pdf
- Use it only as a ceiling check. At Sharpe 0.5, full Kelly means 50% volatility, so an 8% target is 0.16 Kelly; at Sharpe 0.3 it is 0.27 Kelly. INFERENCE (arithmetic).

### What to use
Take the smallest of three sizes: planned-loss size, stress-gap size, hard cap. Then scale the whole book down (never up) to 8% forecast volatility, with stressed correlations. Checks: six positions of 25% at 8.5% pair volatility give book volatility of 5.2% at correlation 0, 8.2% at 0.3, 10.4% at 0.6, 12.2% at 0.9 (arithmetic). That spread is why the correlation cap exists.

## 2. Exits

### Do stops help?
- Kaminski and Lo: under a random walk, a simple in/out stop always lowers expected return (when the asset earns more than the parking asset). With momentum it can help. US equities 1950-2004, monthly, moving to long bonds: some rules added 50 to 100 bp a month **during stop-out periods only**, not overall. VERIFIED (abstract): https://econpapers.repec.org/RePEc:hhs:sifrwp:0063
- Lo and Remorov: tight stops underperform buy-and-hold on US stocks, mainly from trading costs. They can win if serial correlation is high enough. Downside risk falls, but not by much. VERIFIED (thesis abstract): https://dspace.mit.edu/handle/1721.1/107017 . Wide stops checked every 10 days roughly matched buy-and-hold on risk-adjusted terms. SECONDARY: https://www.cxoadvisory.com/equity-premium/stop-losses-on-stock-positions-in-depth
- Clare, Seaton, Smith and Thomas, S&P 500 trend rules: popular stops did not add value; month-end decisions beat more frequent ones; the best stop was the trend signal changing. SECONDARY: https://ideas.repec.org/p/yor/yorken/12-11.html
- For stops: Han, Zhou and Zhu cut the worst month of equal-weighted stock momentum from -49.79% to -11.36% with a 10% stop. Critics note results are before costs and include micro-caps. SECONDARY: https://alphaarchitect.com/2016/08/10/taming-the-momentum-roller-coaster-fact-or-fiction/
- Osler (New York Fed): currency trends are unusually fast where stops cluster, and the effect lasts hours, not days. So a stop at an obvious round number can fill badly. VERIFIED (abstract): https://www.newyorkfed.org/research/staff_reports/sr150.html

### By trade type (INFERENCE from the above unless marked)
| Trade | Primary exit | Price stop | Time stop | Trailing stop |
|---|---|---|---|---|
| Trend | Signal flips or goes flat | Wide disaster stop, 3 x ATR(20) | None | Redundant with the signal; test, do not assume |
| Carry | Rate gap closes, or volatility filter trips | Wide; size matters more than the stop, because losses come as jumps | Re-check monthly | Poor fit |
| Reversal | Target reached or time stop | Tight stops sell just before the bounce; use small size and a wide stop | Yes, 5 days | No |

Carry's crash risk (negative skew) is documented by Brunnermeier, Nagel and Pedersen. SECONDARY: https://www.nber.org/system/files/working_papers/w14054/revisions/w14054.rev2.pdf . I found no strong empirical paper testing stops separately on carry and reversal in forex. Say so rather than cite one.

### Close-only or intraday?
With daily data, use close-only: decide at the close, fill at the next open. Daily high/low cannot tell you whether the stop or the target came first. If you ever use intraday stops with daily bars: assume the stop came first, and fill at the worse of stop and open.

MY SIM, no edge, fat tails (Student t, 4 degrees of freedom), 40% of variance overnight. Loss as a multiple of the planned loss, for trades that hit the stop:

| Stop distance | Close-only mean | p95 | p99 | Intraday mean | p95 | p99 |
|---|---|---|---|---|---|---|
| 2 daily sigma | 1.34 | 2.16 | 2.91 | 1.10 | 1.37 | 1.89 |
| 3 daily sigma | 1.23 | 1.80 | 2.36 | 1.07 | 1.26 | 1.62 |
| 4 daily sigma | 1.17 | 1.60 | 1.97 | 1.05 | 1.18 | 1.51 |

Largest single multiple in 40,000 close-only trials per row was above 9x, once 30x. About 80% of close-only stops lost more than planned.

FINRA states that stop prices are not guaranteed execution prices. VERIFIED: https://www.finra.org/rules-guidance/notices/16-19

### Honest loss wording
- PLANNED = weight x stop distance + costs.
- REALISED = weight x (entry fill to exit fill) + costs + financing. Log the ratio REALISED / PLANNED for every stopped trade.
- STRESS = weight x stress gap for that instrument. This is the number to publish as "maximum loss per trade", with the words "in our stress scenario, not guaranteed".
- Never print "maximum loss" beside the planned number.

## 3. Portfolio limits

### Drawdown theory
- Grossman and Zhou: hold risky assets in proportion to the surplus W - alpha x M, where M is the running peak. VERIFIED (abstract): https://ideas.repec.org/a/bla/mathfi/v3y1993i3p241-276.html . For a Kelly investor: exposure = full Kelly x (1 - lambda x peak / wealth). VERIFIED (restated in): https://arxiv.org/pdf/1311.2550
- Against: Klass and Nowicki show it is not always optimal in discrete time. SECONDARY: https://lup.lub.lu.se/record/223851 . It assumes continuous trading, so gaps can break the floor, and near the floor exposure goes to about zero and recovery stalls. INFERENCE.
- Large drawdowns are normal. With Sharpe 0.5 over 10 years, the chance of a drawdown of at least 1, 2, 3 or 4 annual standard deviations is 97.1%, 43.0%, 9.9% and 1.5%. VERIFIED: https://www.man.com/insights/youre-fired . The same paper finds drawdown rules are most useful when a strategy can go from good to bad.
- Rej, Seager and Bouchaud: the 5% extreme drawdown depth is about 1.50 / Sharpe in annual sigmas, for a 10-year process. VERIFIED: https://arxiv.org/pdf/1707.01457

### How pod shops cut risk
- Often quoted: risk cut around -5% from peak (commonly halved), book closed at -7.5% to -10%. SECONDARY and informal (newsletter, forum): https://youngandcalculated.substack.com/p/what-senior-pms-at-multi-managers , https://www.wallstreetoasis.com/forum/hedge-fund/multi-manager-risk-limits . Resonanz says there is no universal threshold, and that joint de-risking can add to losses. VERIFIED: https://resonanzcapital.com/insights/when-risk-controls-make-diversification-conditional
- Do not copy these levels. A pod is one of many; the firm replaces it. A solo system has no replacement. INFERENCE.

### Permanent halt versus ladder (MY SIM, 8% volatility, 5 / 10 years, before costs)
Ladder = half size at -6%, flat for 20 sessions at -12%, restart at half size with the peak reset, retire at -20% from the all-time peak.

| True Sharpe | Rule | Growth a year | 95th pct drawdown | Time flat | Never trades again |
|---|---|---|---|---|---|
| 0.5 | None | 3.63 / 3.68% | 24.9 / 28.8% | 0% | 0% |
| 0.5 | Permanent halt at -12% | 2.51 / 1.71% | 13.0 / 13.2% | 31 / 54% | 61 / 87% |
| 0.5 | Grossman-Zhou style, floor 80% | 2.88 / 2.76% | 15.9 / 17.3% | 0% | 0% |
| 0.5 | Ladder | 2.86 / 2.81% | 18.9 / 20.1% | 1.6 / 3.7% | 3 / 9% |
| 0 | Permanent halt | -0.26 / -0.09% | 13.0 / 13.1% | 52 / 73% | 88 / 99% |
| 0 | Ladder | -0.29 / -0.15% | 20.2 / 20.4% | 6 / 20% | 17 / 47% |

Reading: every drawdown rule costs growth when the edge is real and independent of drawdown. The ladder costs about 0.8 points a year at Sharpe 0.5. It buys a lower tail, not more return. With no edge, the permanent halt looks good only because it stops playing.

### Traps
- Restarting "when the drawdown recovers" can never happen while flat. That is the permanent-halt bug. Restart must depend on time or on a shadow book.
- Resetting the peak hides cumulative loss, so also track the all-time peak and retire at -20%.
- If the system retires in the backtest, print the date and run a shadow book to the end. Show both curves.
- Do not tune these levels on results. Freeze them before the holdout.

## 4. Profit targets
Formula: monthly target = Sharpe_assumed x volatility / 12. P(hit) = Phi((mu_m - T) / sigma_m), with sigma_m = volatility / sqrt(12). Assume half the development-period Sharpe, capped at 0.5 (INFERENCE).

At 8% volatility, sigma_m = 2.31%:

| True Sharpe | +0.33% | +0.5% | +1% | +2% | +5% | Losing month | Losing year |
|---|---|---|---|---|---|---|---|
| 0 | 44% | 41% | 33% | 19% | 2% | 50% | 50% |
| 0.3 | 48% | 45% | 36% | 22% | 2% | 47% | 38% |
| 0.5 | 50% | 47% | 39% | 24% | 2% | 44% | 31% |
| 0.8 | 54% | 51% | 42% | 26% | 3% | 41% | 21% |
| 1.0 | 56% | 53% | 44% | 28% | 3% | 39% | 16% |

- State in advance: "+0.33% net a month; we expect to hit it in about 6 months of 12. At least 6 of 12: 61% likely if Sharpe is 0.5, 44% if there is no edge."
- Evidence needed: about 25 years to show a true Sharpe of 0.5 is above zero (5% one-sided, 80% power). About 10 years at 0.8. (Arithmetic: (2.487 / Sharpe)^2.)
- If forecast volatility after filters is lower than 8%, recompute the target. Do not raise size to meet it.

**Stopping after the target hurts.** MY SIM, Sharpe 0.5, target +0.33%: the hit rate rises from 50% to 81%, while the mean month falls from 0.35% to 0.12%. The worst 1% of months hardly changes (-4.90% to -4.72%). You cut the winners and keep the losers. Trend rules suffer more, since a few large months carry them (INFERENCE). So: the target is a report line, never a trading signal.

## 5. Costs

### Forex
- OANDA UK lists EUR/USD from 0.6 pips and USD/JPY from 1.3 pips ("from" means minimum). VERIFIED: https://oanda.com/uk-en/trading/our-pricing . Roughly 0.5 and 0.8 bp full spread (INFERENCE, at about 1.17 and 157).
- Interactive Brokers: 0.20 bp commission, USD 2 minimum, first tier. SECONDARY (page refused my request): https://www.interactivebrokers.com/en/pricing/commissions-spot-currencies.php
- Real corporate clients on EUR/USD forwards: mean 6.9 pips, median 2.0, 90th percentile 31.0. VERIFIED: https://www.imf.org/-/media/files/publications/wp/2019/wpiea2019100.pdf.md . A warning that small clients can pay far more than screen spreads.
- Financing: OANDA's FX admin fee averages 1.00% a year for most pairs, on top of the market swap rate. Daily charge = size x rate / 365. VERIFIED: https://oanda.com/uk-en/trading/financing-costs . That is 0.27 bp a day of notional, or 1.2% of equity a year at 120% gross.
- **Use, one way, all-in:** EUR, JPY, GBP 1.5 bp; AUD, CAD, CHF, NZD 2.5 bp; NOK, SEK 4 bp. Financing: rate differential minus 1.00% a year. INFERENCE, set above the published minimums. I found no current G10 spread table I could open.

### Liquid US ETFs
- State Street, 30 June 2026: spread cost from mid 0.07 bp SPY, 0.18 IVV, 0.17 VOO, for a USD 25m order. VERIFIED: https://www.ssga.com/us/en/intermediary/insights/spy-liquidity-flexibility-to-navigate-any-market . Issuer marketing, so treat as a floor.
- SEC Section 31 fee: USD 20.60 per million on sales from 4 April 2026 (0.21 bp). VERIFIED: https://www.sec.gov/rules-regulations/fee-rate-advisories/2026-2
- Market impact: a very large manager paid 11.21 bp on the average large-cap trade in the 2012 draft. VERIFIED: https://conference.nber.org/conf_papers/f68262/f68262.pdf . Not relevant at small size.
- **Use:** 1 bp one way for SPY-like funds, 3 bp for other liquid ETFs. Short borrow: 0.5% a year (INFERENCE, no source opened).

### NSE, rates from 1 April 2026
| Item | Delivery shares | Index or stock futures |
|---|---|---|
| STT | 0.1% buy and 0.1% sell | 0.05% sell (was 0.02%) |
| Exchange charge | 0.00307% each side | 0.00183% each side |
| SEBI fee | Rs 10 per crore each side | same |
| Stamp duty | 0.015% buy | 0.002% buy |
| GST | 18% on brokerage + SEBI + exchange charges | same |
| Brokerage (Zerodha) | 0 | lower of 0.03% or Rs 20 an order |
| Depository | Rs 15.34 per share sold per day | none |
| **Round trip before slippage** | **22.2 bp + Rs 15.34** | **6.0 bp** (Rs 15 lakh contract assumed) |

VERIFIED: https://zerodha.com/charges/ and https://zerodha.com/marketintel/bulletin/445377/revision-in-stt-securities-transaction-tax-from-1st-april-2026 . NSE's own circular (https://nsearchives.nseindia.com/content/circulars/FATAX73524.pdf) timed out for me: SECONDARY.
- Equity ETFs such as an index fund: STT 0.001% on delivery sale only. SECONDARY: https://support.zerodha.com/category/account-opening/charges-at-zerodha/articles/stt-etfs
- NIFTY 50 impact cost: 0.02% for a Rs 50 lakh basket, September 2024. SECONDARY: https://nseindia.com/products-services/indices-nifty50-index
- **Use, round trip:** delivery 28 bp, NIFTY futures 9 bp, plus about 9 bp for each monthly roll (slippage part is INFERENCE).
- Use today's higher taxes on the whole history, and say so. It is conservative and simple. Income tax is excluded; say that too.

### Stress and break-even
- Rerun at 1x, 2x, 3x and 5x cost; pass = net Sharpe above 0 at 2x (INFERENCE).
- On days when 5-day volatility is over 2x its 60-day value, charge 3x.
- Break-even cost (bp one way) = 10,000 x gross profit before trading costs / total traded notional. Report break-even divided by assumed cost; under 2 is fragile.
- Drag example: trading 24x equity one way a year costs 0.36% at 1.5 bp, 0.72% at 3 bp, 1.44% at 6 bp (arithmetic).

## 6. Stress tests

### Scenarios, from Federal Reserve H.10 daily noon rates (VERIFIED; moves are my arithmetic)
| Event | Move |
|---|---|
| AUD/USD, 6 Oct 2008 | -7.9% in a day |
| AUD/USD, 1 to 27 Oct 2008 | -23.5% |
| 24 Oct 2008 | AUD/USD -7.4%, USD/JPY -5.1%, AUD/JPY -12.1% |
| Swiss floor set, 2 to 6 Sep 2011 | USD/CHF +9.3%, EUR/CHF +7.7% |
| Swiss floor removed, 15 Jan 2015 | USD/CHF -12.2%, EUR/CHF -13.8%; next day -4.9% and -5.6% |
| Brexit vote, 24 Jun 2016 | GBP/USD -7.8%, then -3.1% next session |
| Sterling flash, 7 Oct 2016 | Only -1.7% on daily noon data |
| GBP/USD, 9 to 19 Mar 2020 | -11.0% |
| GBP/USD, 22 to 26 Sep 2022 | -5.0% |
| USD/JPY, 10 Nov 2022 | -3.0% |
| USD/JPY, 10 Jul to 5 Aug 2024 | -11.0%; worst single day -2.2% |

Sources: https://www.federalreserve.gov/releases/h10/hist/dat00_sz.htm , dat00_ja.htm , dat00_uk.htm , dat00_al.htm , dat00_eu.htm in the same folder.

- Daily data hides intraday crashes: sterling fell nearly 10% in about 40 seconds on 7 Oct 2016 and mostly recovered in ten minutes. VERIFIED: https://bankunderground.co.uk/2018/03/08/the-2016-sterling-flash-episode/
- August 2024: VIX passed 60 before the open and closed under 40. VERIFIED: https://bis.org/publ/qtrpdf/r_qt2409a.htm
- Later: the yen rose more than 3% intraday on 30 Jul 2026 on intervention. VERIFIED: https://fortune.com/2026/08/03/yen-rises-amid-speculation-of-more-intervention-after-u-s-support/
- Equity gaps: S&P 500 -11.98% on 16 Mar 2020. SECONDARY: https://www.investing.com/news/stock-market-news/wall-street-dives-sp-500-sheds-2-trillion-in-value-2111230 . NIFTY -12.98% on 23 Mar 2020. SECONDARY: https://www.equitymaster.com/indian-share-markets/03/23/2020/Sensex-Posts-Biggest-One-Day-Fall-Nifty-Ends-Below-7650-Mark
- Brokers failed too: FXCM reported about USD 225m of client negative balances after 15 Jan 2015. SECONDARY: https://www.financemagnates.com/forex/brokers/fxcm-announces-massive-hit-due-chf-volatility/

### Method for daily data
1. **Shock replay.** Multiply today's weights by each scenario's one-day and multi-day moves, with no stop allowed to help. Report the worst.
2. **Stationary block bootstrap.** Resample daily strategy returns in blocks with random (geometric) length, mean 20 days; repeat with 5 and 60. 2,000 paths. Take whole days across all pairs together, to keep correlation. Politis and White give an automatic block length, corrected in 2009. SECONDARY: https://public.econ.duke.edu/~ap172/Patton_Politis_White_2009.pdf
3. **Rerun the drawdown ladder on each path.** Do not bootstrap returns that already include halts: feed in unhalted returns, then apply the ladder.
4. **Haircut paths.** Repeat with the mean set to half, and to zero. Bootstrapping a lucky backtest gives lucky paths.
5. **Report** median and 95th percentile drawdown, P(-12%), P(-20%), P(losing year).

Risk of ruin check, steady drift: P(ever falling D below start) = exp(-2 x Sharpe x D / volatility). At 8% volatility: D = 12% gives 41%, 22%, 9% for Sharpe 0.3, 0.5, 0.8; D = 20% gives 22%, 8%, 2%. This is optimistic: it assumes no fat tails and a known edge, and it measures from the start, not the peak.

## 7. Pre-trade risk check
The model is the US market access rule: block orders that exceed preset credit or capital limits, exceed price or size limits, or look like duplicates. VERIFIED: https://www.govinfo.gov/content/pkg/CFR-2011-title17-vol3/pdf/CFR-2011-title17-vol3-sec240-15c3-5.pdf . The limits below are mine.

Run in order. BLOCK stops the order; CUT reduces its size and continues. Orders that only reduce risk skip checks 4 to 15.

| # | Check | Limit | Code | Message | Override |
|---|---|---|---|---|---|
| 1 | Data valid | No missing, zero or non-finite price; high >= low | DATA_BAD | "Price data for {pair} is broken. No order." | Never |
| 2 | Data fresh | Price at most 1 session old; macro data within its own limit | DATA_STALE | "Latest {pair} price is {n} sessions old." | Never for entries |
| 3 | No look-ahead | Every input's release time is before the decision time | TIME_LEAK | "{factor} used data not yet published." | Never |
| 4 | Retired | -20% from all-time peak | RETIRED | "Lost 20% from its peak. Strategy is closed." | Never |
| 5 | Drawdown halt | -12%, 20 sessions | DD_HALT | "Down {x}%. Paused until {date}." | Never shorten; may extend |
| 6 | Loss limits | Day 1.5%, week 2.5%, month 4% | LOSS_DAY / WEEK / MONTH | "Monthly loss limit reached. No new trades until {date}." | Never |
| 7 | Price jump | Move over 6 daily sigmas | PRICE_JUMP | "{pair} moved {x}%. Check the data." | Yes, after a second source agrees |
| 8 | Duplicate | Same pair, side and date | DUPLICATE | "This order was already sent." | Never |
| 9 | Stop exists | Stop set, 3 x ATR(20) away | NO_STOP | "No exit price, so no trade." | Never |
| 10 | Edge beats cost | Expected gain at least 2x round-trip cost | COST_HIGH | "Expected gain is too small for the cost." | Yes, to skip only |
| 11 | Planned loss | 0.50% of equity | RISK_TRADE | "Size cut to risk 0.50%." | Lower only |
| 12 | Stress loss | 2.0% of equity | RISK_GAP | "Size cut: a shock could cost {x}%." | Lower only |
| 13 | Position cap | 30% of equity | CAP_POSITION | "Size cut to the 30% cap." | Lower only |
| 14 | Currency and gross | Any currency net 75%; gross 150% | CAP_CCY / CAP_GROSS | "Too much {ccy} already held." | Lower only |
| 15 | Book volatility and stress | 8% forecast; worst scenario 6% | CAP_VOL / CAP_STRESS | "Book too risky. All sizes scaled by {x}." | Lower only |
| 16 | Minimum size | Under 2% of equity after cuts | TOO_SMALL | "Trade too small after risk cuts. Stay out." | Yes, to skip only |

One rule covers all of it: **a human may always make the book smaller, never larger.** Log every override with time, name, old value, new value and reason. Log every check, including passes.

## 8. Complete recommended rule set
| Rule | G10 forex vs USD | One index ETF or NIFTY future |
|---|---|---|
| Decide / fill | Close t / open t+1 | same |
| Volatility | Max of 20- and 60-day EWMA half-life, to t | same |
| Stop | 3 x ATR(20) from entry, checked at close, filled next open, never widened | same |
| Planned loss per trade | 0.50% of equity | 1.50% |
| Stress gap | 8% default; NOK, SEK, NZD 10%; CHF 17% | 12% US; 13% NIFTY |
| Stress loss per trade | 2.0% | 6.0% |
| Position cap | 30% | 50% |
| Max positions | 6 | 1 |
| Gross / net per currency | 150% / 75% | 50% / n.a. |
| Book volatility cap | 8% a year, scale down only | same |
| Correlation used | Max of 60-day estimate and 0.5 in the loss direction | n.a. |
| Volatility shock | 5-day over 2x 60-day: half size for new entries, 3x cost | same |
| Time stop | Reversal 5 days; carry re-checked monthly; trend none | same |
| Rebalance | Only if weight is off by over 20% of target | same |
| Loss limits | Day 1.5%: no entries next session. Week 2.5%: none until Monday. Month 4%: none until the 1st | same |
| Drawdown | -6% half size. -12% flat 20 sessions, then reset the working peak, half size until +3% or 63 sessions. -20% from all-time peak: retire | same |
| Target | +0.33% a month net, reporting only, 50% likely | same |
| Kelly check | Never above 0.25 x Kelly using half the development Sharpe | same |

Notes
- CHF stress 17% covers the two-day 2015 move (-16.6%). It limits CHF to about 11.8% of equity.
- The stress gaps come from history. Applying them to earlier dates uses hindsight, in the cautious direction. Say so.
- Loss limits act on new entries from the next session, since daily data cannot act mid-day. Exits always go through.
- Under normal returns at 8% volatility, the day, week and month limits would each fire less than once a year (0.33, 0.52, 0.36). Real tails will fire the daily one more often.
- The levels -6 / -12 / -20 are 0.75, 1.5 and 2.5 annual sigmas. They are my choice, not a published optimum.
- The 0.25 Kelly line can bind: with a half-Sharpe of 0.3, 8% volatility is 0.27 Kelly, so volatility drops to 7.5%.

## 9. BUILD THIS (hours are rough estimates for one person with coding agents)
1. **Pre-trade risk check with reason codes** (2 h). Section 7 as one pure function returning size, codes and messages. Test: one failing case per code, plus a random-input test that no accepted order breaks a limit. Why: covers risk marks and "reason for each trade", and suits a live edit.
2. **Three-number loss display and gap audit** (1 h). Planned, realised, stress. Test: a made-up 10% gap through the stop must book the full loss. Report the realised/planned histogram. Why: an honest answer to "maximum loss per trade".
3. **Drawdown ladder with timed restart and shadow book** (1.5 h). Test: a falling-then-rising path must halt, restart on the exact session, and retire at -20%. Show permanent halt against ladder. Why: a visible bug most backtests hide.
4. **Three-way sizing** (1 h). min(planned, stress, cap), then book scaling. Test: hand-worked example; size never rises when volatility or correlation rises.
5. **Cost ladder and break-even** (1 h). 1x, 2x, 3x, 5x, plus financing on its own line. Test: zero-cost run equals gross; cost equals notional x rate by hand.
6. **Target card with odds stated first** (0.5 h). Commit the target and probability before the holdout; then show hits against the binomial range. Test: formula matches the table in section 4.
7. **Shock replay and block bootstrap** (1.5 h). Test: block length 1 matches plain resampling; fixed seed reproduces.
8. **Exit comparison** (1 h). Signal only, signal + 3 ATR, signal + time stop, on development data only. Report even if the stop hurts. Why: matches the evidence that stops often do.

Total about 9.5 h. If time is short, build 1 to 6 (7 h).

## 10. DO NOT BUILD
- Full or half Kelly sizing.
- A permanent halt, or a restart that waits for recovery while flat.
- Stopping, or raising size, because of the monthly target.
- Intraday stops simulated from daily high and low.
- Trailing-stop tuning, or a grid search over stop distances.
- Optimised equal-risk-contribution weights; the simple caps do the job for six positions.
- A market impact model. At this size it is noise.
- Averaging down, grids or martingale.
- EUR/CHF or other managed or pegged currencies.
- Any claim that volatility targeting improves forex returns.

## 11. What I could not verify
- Full text of Kaminski-Lo, Lo-Remorov, Clare et al., Grossman-Zhou and Barroso-Detzel: abstracts, theses or second-hand only.
- Interactive Brokers pages and NSE pages: refused or timed out.
- A current G10 spread table; pod-shop limits from any official source; intraday EUR/CHF low in January 2015.
- H.10 rates after November 2024, so the 2025 and 2026 moves are not in the table except the one press report.
