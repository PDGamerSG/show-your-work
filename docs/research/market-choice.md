# Market selection and the discarded dollar-yen experiment

We tested a Tokyo dollar-yen strategy on 2008–2017. It lost 1.4%. The most-traded price beat the midpoint benchmark but underperformed most matched placebos. We dropped this design before writing the [final rules](../../rules.toml). The 2017 overlap with TradeMaster’s final test is documented in the [follow-up analysis](../../README.md#two-checks-after-the-result).

> If a trading rule saves money by refusing trades, how do we know that it refused the right ones?

---

## 1. Market selection

I screened primary publications, exchange documentation, central-bank data, research papers and trading-cost disclosures. I also retrieved and independently recalculated the proposed FX development dataset.

**Evidence labels**

- **VERIFIED** — Primary source opened, or calculation performed directly on the linked source data.
- **SECONDARY** — Abstract or indirect evidence only.
- **INFERENCE** — My design recommendation, estimate or interpretation.

### Currency data

**VERIFIED — Bank of Japan data.** The BOJ publishes USD/JPY and EUR/USD observations at 09:00 and 17:00 JST. It also publishes the daily trading range and a central rate representing the most heavily traded price by transaction value. The daily publication occurs around 17:50 JST.

[BOJ daily exchange rates](https://www.boj.or.jp/en/statistics/market/forex/fxdaily/) · [BOJ methodology, Japanese original](https://www.boj.or.jp/statistics/outline/exp/exrateyen.htm) · [English statistical notes](https://www.boj.or.jp/en/statistics/outline/note/notest2.htm)

**VERIFIED — Practical availability.** I retrieved six complete series covering 2,696 trading days from January 2007 through December 2017, without payment or authentication. The API returned matching dates across all six series.

[Exact development-data request](https://www.stat-search.boj.or.jp/api/v1/getDataCode?format=json&lang=en&db=FM08&startDate=200701&endDate=201712&code=FXERD01,FXERD02,FXERD03,FXERD04,FXERD05,FXERD34)

**VERIFIED — Reproduction conditions.** BOJ permits credited copying subject to exceptions, including commercial use. Its API has separate attribution and service-publication conditions. A prize competition's classification is not explicitly resolved by those terms. Keep raw data unchanged, credit BOJ, separate its licence from the code licence and avoid claiming unrestricted redistribution.

[BOJ reproduction notice](https://www.stat-search.boj.or.jp/ssi/docs/info/notice_en.html) · [API conditions](https://www.stat-search.boj.or.jp/ssi/docs/info/api_notice_en.pdf)

**INFERENCE — Advantage.** One market, one traded pair, one timezone, one completed trade per eligible day, no futures rolls, no corporate actions, no overnight financing assumption and signed decisions that make intuitive sense.

### Other markets

| Market | VERIFIED evidence | INFERENCE — decisive weakness |
|---|---|---|
| US ETFs | [SEC ETF guidance](https://www.investor.gov/introduction-investing/investing-basics/investment-products/mutual-funds-and-exchange-traded-2) distinguishes market prices, distributions and NAV. [Alpha Vantage](https://www.alphavantage.co/documentation/) restricts full daily histories to premium keys. [yfinance](https://ranaroussi.github.io/yfinance/index.html) flags personal-use restrictions. | Excellent investment research project. Distribution-adjusted accounting and data rights add work. Monthly rotation produces relatively few independent decisions. |
| NSE equities | [NSE research-data catalogue](https://nsearchives.nseindia.com/web/sites/default/files/inline-files/Data%20list%20under%20NSE%20Data%20Sharing%20Policy%20for%20Research%20and%20Analysis_20250728.pdf) includes historical OHLC data. [NSE data policy](https://archives.nseindia.com/web/sites/default/files/inline-files/NSE_Data_Sharing%26Usage_Policy.pdf) governs redistribution. [SEBI's trading framework](https://www.sebi.gov.in/sebi_data/commondocs/dec-2024/RE_Chapter%201%20-%20Trading%20-%20NEW_p.pdf) requires delivery obligations to be honoured. | A historical universe introduces survivor selection, corporate actions, changing taxes and short-sale accounting. Already crowded. |
| Index futures | [CME contract specifications](https://www.cmegroup.com/markets/equities/sp/micro-e-mini-sandp-500/specs) establish contract multipliers and ticks. [CME roll conventions](https://www.cmegroup.com/trading/equity-index/rolldates.html) and [settlement-data documentation](https://www.cmegroup.com/articles/faqs/access-to-cme-group-settlement-data-faq.html) establish additional data requirements. | Strong research potential. Raw contract continuity, rolls, margin and historical licensing are substantial implementation risks. |

One frequently proposed alternative deserves particular caution.

**VERIFIED — Federal Reserve H.10** contains daily noon exchange rates released on a weekly schedule. Treating each historical observation as immediately published would introduce an availability error. [Federal Reserve release methodology](https://www.federalreserve.gov/releases/H10/about.htm)

---

## 2. What the literature actually supports

| Research | VERIFIED finding | Limitation for this project |
|---|---|---|
| Hurst, Ooi & Pedersen, 2017, [A Century of Evidence on Trend-Following Investing](https://www.aqr.com/-/media/AQR/Documents/Insights/Journal-Article/AQR-JPM-Fall-2017.pdf) | Examines trend strategies across 67 markets using monthly trading and several horizons. | Diversified monthly results provide limited support for predicting a single eight-hour FX session. |
| Huang et al., 2020, [Time Series Momentum: Is It There?](https://assets.super.so/e46b77e7-ee08-445e-b43f-4ffd88ae0a0e/files/0f0ce3d1-afa7-4f53-bbab-ef381ce971b7.pdf) | Individual-asset evidence was weak. Forty-seven of 55 assets missed their stated individual significance threshold. | A direct warning against transferring diversified momentum claims to USD/JPY. |
| Krohn, Mueller & Whelan, 2021, [Foreign Exchange Fixings and Returns Around the Clock](https://www.bankofcanada.ca/wp-content/uploads/2021/10/swp2021-48.pdf), Table IX | Finds systematic intraday return patterns across nine currencies during 1999–2019. Full indicative trading costs eliminate profitability in most studied windows. | Strong reason to investigate session behaviour and an equally strong reason to expect disappointing net results. |
| Ito & Yamada, 2016, [Puzzles in the Forex Tokyo Fixing](https://www.nber.org/system/files/working_papers/w22820/w22820.pdf), §5 | Documents predictable order imbalances around the Tokyo fixing, including calendar effects. | A short-lived fixing effect cannot establish an advantage over an entire trading day. |
| Cespa et al., 2021, [Foreign Exchange Volume](https://openaccess.city.ac.uk/id/eprint/26188/1/DP16128.pdf) | Their multi-currency transaction dataset associates unusually low trading volume with stronger subsequent reversals. | Their volume measure differs materially from BOJ's most-traded price. |
| Neely & Weller, [Intraday Technical Trading in the Foreign Exchange Market](https://fraser.stlouisfed.org/files/docs/publications/frbsl_wp/1999-016.pdf) | Out-of-sample technical strategies failed to establish excess returns under realistic costs and trading hours. | Particularly relevant negative evidence for the proposed system. |

**INFERENCE — Research opportunity.** I could not find a primary study establishing that BOJ series `FXERD05`, used as a previous-session directional confirmation, improves next-session USD/JPY trading after costs.

That is a worthwhile hypothesis to investigate. It is not evidence of scientific novelty or profitability.

---

# 3. Three complete concepts

## Concept A — The busiest price in Tokyo

A system asks whether yesterday's most heavily traded exchange rate can distinguish tomorrow's worthwhile trades from expensive guesses.

### Five factors

All formulas below are **INFERENCE** and use information available after completed Tokyo day \(t\).

Define:

- \(O_t,C_t\) — USD/JPY 09:00 and 17:00 midpoints.
- \(H_t,L_t\) — reported highest and lowest traded prices.
- \(M_t\) — BOJ most-traded price.
- \(X_t\) — EUR/USD 17:00 midpoint.
- \(R_t=(H_t-L_t)/C_t\).

| Factor | Exact formula | Economic hypothesis |
|---|---|---|
| 1. Earlier trend | \(T=\operatorname{sign}(C_{t-20}/C_{t-80}-1)\) | Persistent macroeconomic repricing may survive short-term noise. |
| 2. Dollar confirmation | \(D=-\operatorname{sign}(X_t/X_{t-5}-1)\) | Dollar strength against another major currency may corroborate the USD/JPY direction. |
| 3. Tokyo session drift | \(S=\operatorname{sign}(\sum_{j=t-19}^{t}\ln(C_j/O_j))\) | Recurrent local trading flows may create a session-specific tendency. |
| 4. Range shock | \(G=[R_t\le2\,\mathrm{median}(R_{t-60:t-1})]\) | An unusually large range may indicate an unstable trading environment. |
| 5. Most-traded-price confirmation | \(A=\operatorname{sign}(C_t-M_t)\) | A close beyond the busiest price may indicate persistent directional pressure. |

Factor 5 is the bonus candidate. The inspiration comes directly from the [BOJ's definition of its central rate](https://www.boj.or.jp/statistics/outline/exp/exrateyen.htm).

The broader-dollar hypothesis has support as a general mechanism from [Lustig, Roussanov & Verdelhan](https://www.nber.org/system/files/working_papers/w14082/w14082.pdf). The specific five-day EUR/USD proxy remains an assumption.

### Decision engine

```text
d = +1 if at least two of T, D, S equal +1
d = -1 if at least two of T, D, S equal -1
d =  0 otherwise

If risk controls block trading → STAY OUT
If G is false                 → STAY OUT
If d is zero                  → STAY OUT
If A differs from d           → STAY OUT
Otherwise                     → BUY or SELL according to d
```

BUY means long USD against JPY. SELL means short USD against JPY.

### Execution and risk

- Decide after the previous BOJ daily publication.
- Enter next Tokyo business day at the simulated 09:00 execution price.
- Exit at 17:00.
- One position maximum.
- Initial simulated equity of ¥10 million.
- Two-pip round-trip cost, with a four-pip stress test.
- Planned trade-loss budget of 0.5% under a 10% adverse exchange-rate shock.
- Five-session pause after a realised loss exceeding 0.5%.
- Permanent halt within the evaluation period at 6% peak-to-trough drawdown.
- Monthly net profit objective of 0.10%.

The full sizing formula appears in the pre-registration below.

### Limitations

Several factors express related momentum hypotheses. Yesterday's busiest price may become irrelevant overnight. The BOJ observes a portion of a decentralised market, and its midpoints are not executable quotes.

**Likely result — INFERENCE.** Weak directional predictability, material cost drag and potentially useful risk filtering. My development experiment supports that expectation.

---

## Concept B — Three assets, one seat

Each month, stocks, government bonds and gold compete for one portfolio position, and cash wins when none qualify.

Universe: US-listed SPY, IEF and GLD. Their respective exposures are documented by [State Street](https://www.ssga.com/us/en/institutional/etfs/state-street-spdr-sp-500-etf-trust-spy), [iShares](https://www.ishares.com/us/products/239456/ief-ishares-7-10-year-treasury-bond-etf) and [SPDR Gold Shares](https://www.ssga.com/library-content/products/factsheets/etfs/us/factsheet-us-en-gld.pdf).

**INFERENCE — Rules.** Let \(P\) be a distribution-adjusted total-return series and \(r\) daily returns.

| Factor | Formula | Reason |
|---|---|---|
| Absolute trend | \(P_t>SMA_{200}(P)\) | Avoid prolonged declines. |
| Relative leadership | Highest \(P_t/P_{t-126}-1\) in universe | Allocate towards the strongest asset. |
| Consistency | At least four positive blocks across the last six non-overlapping 21-day periods | Distinguish persistent gains from one large jump. |
| Drawdown | \(P_t/\max(P_{t-62:t})-1>-8\%\) | Reject severely damaged trends. |
| Volatility expansion | \(\sigma_{20}(r)/\sigma_{120}(r)<1.5\) | Reduce exposure during instability. |

**Decision:** At month-end select the relative leader. BUY if it passes at least three of the other four checks. SELL any previous holding that no longer qualifies. Otherwise STAY OUT. Resolve ties alphabetically.

**Sizing:** \(w=\min(0.5,0.08/(\sqrt{252}\sigma_{20}),0.005/0.05)\). Execute next open using whole shares. Simulate five basis points each side. Exit next open after a 5% closing loss or at the next rebalance. Halt at 8% portfolio drawdown. Target 0.25% monthly.

**Likely result — INFERENCE:** Reduced drawdowns in some sustained declines, meaningful cash drag during strong recoveries.

**Limitations.** Three instruments and monthly decisions generate limited independent observations. The filters overlap. Exposure reduction can masquerade as superior risk management.

**Verdict:** Strong backup if clean, appropriately licensed data are already available.

---

## Concept C — The price of fear

Trade the changing relationship between current market fear and its expected future level using VIX futures.

**VERIFIED.** Cboe publishes [historical VIX values](https://www.cboe.com/tradable-products/vix/vix-historical-data) and [futures price and volume data](https://www.cboe.com/markets/us/futures/market-statistics/historical-data/futures). Standard VX contracts have a $1,000 multiplier and ordinary outright tick value of $50 under its [contract rules, chapter 12](https://cdn.cboe.com/resources/regulation/rule_book/cfe-rule-book.pdf).

**INFERENCE — Rules.** Let \(V\) be spot VIX and \(F_1,F_2,F_3\) successive standard monthly contracts, beginning with the first contract having at least ten scheduled trading days remaining.

| Factor | Formula | Reason |
|---|---|---|
| Spot basis | \(\operatorname{sign}(V-F_1)\) | Potential convergence towards current volatility. |
| Near slope | \(\operatorname{sign}(F_1-F_2)\) | Detect immediate volatility stress. |
| Far slope | \(\operatorname{sign}(F_2-F_3)\) | Test whether stress extends along the curve. |
| Momentum | \(\operatorname{sign}(F_{1,t}-F_{1,t-5})\), same contract | Detect persistent repricing. |
| Shock brake | \(|\Delta F_1|<2\,\mathrm{median}_{60}(|\Delta F_1|)\) | Avoid extreme volatility transitions. |

**Decision:** Three agreeing directional votes plus the shock brake. Enter next settlement proxy, exit one settlement later using the same contract. No overlapping positions.

**Sizing:** $5 million simulated account. Maximum one contract, requiring a ten-point adverse shock plus $110 assumed round-trip trading cost to fit a 0.5% budget. Halt at 6% drawdown. Target 0.25% monthly.

**Likely result — INFERENCE:** Attractive-looking calm-period returns with serious vulnerability to sudden volatility repricing.

**Limitations.** Related curve factors double-count information. Settlement execution, liquidity, margin and contract selection are difficult to reproduce convincingly.

The [New York Fed's volatility-term-premium research](https://www.newyorkfed.org/medialibrary/media/research/staff_reports/sr867.pdf) supports studying the relationship. The [BIS account of February 2018](https://www.bis.org/publications/equity-market-turbulence-5-february-role-exchange-traded-volatility-products) illustrates its risks. [Cboe's usage terms](https://www.cboe.com/terms/) also complicate bundling data.

---

# 4. The actual development experiment

The experiment used 2007 for warm-up and January 2008 through December 2017 for evaluation.

**VERIFIED — My calculations from the [BOJ development dataset](https://www.stat-search.boj.or.jp/api/v1/getDataCode?format=json&lang=en&db=FM08&startDate=200701&endDate=201712&code=FXERD01,FXERD02,FXERD03,FXERD04,FXERD05,FXERD34).** A separate calculation using decimal arithmetic reproduced the transaction count, winning trades, fees and final equity.

The results below cover only the development period for this discarded design.

### Performance

| Metric | Development result |
|---|---:|
| Eligible sessions | 2,451 |
| Completed trades | 1,153 |
| BUY / SELL | 488 / 665 |
| Winning trades | 561 |
| Win rate | 48.66% |
| Gross P&L | −¥33,210 |
| Modelled costs | ¥106,780 |
| Net P&L | **−¥139,990** |
| Total net return | **−1.3999%** |
| Maximum drawdown | 1.5159% |
| Worst individual loss | 0.1842% |
| Months reaching +0.10% | 2 of 120 |
| Four-pip stress return | −2.4574% |

### What each factor contributed

**VERIFIED — Same development calculation.** I removed each directional vote individually, leaving its two remaining votes to agree. Removing a gate makes it unconditional.

| Removed component | Result without it | Effect of including it |
|---|---:|---|
| Earlier trend | −0.7214% | Harmful |
| Dollar confirmation | −0.9357% | Harmful |
| Tokyo session drift | −0.6124% | Harmful |
| Range shock check | −1.4523% | Slightly helpful |
| Most-traded price | −1.0349% | Harmful |
| **Complete strategy** | **−1.3999%** | — |

These comparisons include turnover and exposure changes. They establish mechanical contributions under this decision rule. They cannot establish independent economic causality.

### The strongest finding

The unusual factor deserves three comparisons.

| Comparison | Observed result |
|---|---:|
| Against ordinary high–low midpoint | +0.163 net pips/session |
| Against allowing every otherwise eligible trade | −0.297 net pips/session |
| Matched placebo filters beaten | 226 of 999 |
| 95% block-bootstrap interval against midpoint | −0.401 to +0.724 pips/session |

**Interpretation — INFERENCE.** The factor beats the midpoint, fails against removal, and underperforms most matched placebos. Its apparent advantage is insufficient evidence of useful predictive information.

### Other benchmarks

| Strategy | Development return |
|---|---:|
| Cash | 0.0000% |
| Always long during Tokyo session | −4.3943% |
| Always short during Tokyo session | −0.0281% |
| Earlier-trend vote alone | −0.8327% |
| Midpoint replacement | −1.5992% |
| Proposed five-factor strategy | −1.3999% |

These results remove any justification for claiming a profitable strategy today.

### Risk-management correction

**VERIFIED — Initial experiment.** My first sizing rule used the larger of a 2% adverse move and three times the trailing median trading range. It breached the planned 0.5% loss budget three times and reached a 6.0853% drawdown.

I kept the directional system unchanged and reduced position sizes using a 10% adverse-move scenario.

**VERIFIED — External motivation.** Historical currency dislocations can be severe. The BIS documents a dollar decline exceeding 13% against the yen over two days in October 1998. [BIS Annual Report, chapter VI](https://www.bis.org/publications/annual-report-1999.pdf#page=113)

**INFERENCE.** Ten percent is a deliberate stress assumption. It is not a guaranteed maximum market move. Disclose both development sizing versions in the AI and experiment log.

---

# 5. Exact proposed pre-registration

Freeze the following before evaluating any additional strategy results.

## Data and chronological splits

| Period | Dates | Permitted use |
|---|---|---|
| Warm-up | 2007-01-01 through 2007-12-31 | Historical windows |
| Development | 2008-01-01 through 2017-12-31 | Already examined |
| Validation | 2018-01-01 through 2019-12-31 | One engineering and stability evaluation |
| Locked test | 2020-01-01 through 2025-12-31 | One final evaluation |
| Excluded | 2026 | Avoid incomplete year and preserve additional future evaluation |

**Universe:** USD/JPY spot, Tokyo interbank market. EUR/USD provides an input only.

**VERIFIED — Exact data identifiers.**

| BOJ FM08 series | Meaning |
|---|---|
| FXERD01 | USD/JPY 09:00 |
| FXERD02 | USD/JPY high |
| FXERD03 | USD/JPY low |
| FXERD04 | USD/JPY 17:00 |
| FXERD05 | USD/JPY most-traded central rate |
| FXERD34 | EUR/USD 17:00 |

[API manual](https://www.stat-search.boj.or.jp/info/api_manual_en.pdf) · [Working development request](https://www.stat-search.boj.or.jp/api/v1/getDataCode?format=json&lang=en&db=FM08&startDate=200701&endDate=201712&code=FXERD01,FXERD02,FXERD03,FXERD04,FXERD05,FXERD34)

The daily API uses `YYYYMM` date parameters. I verified that an eight-digit date produced a frequency error and the six-digit format worked.

### Reproducibility fingerprint

My 2,696-row development input has the following SHA-256 fingerprint.

```text
8a0209f19adad300f2b30fdb2648f49bc64f790fb6c769b90b97f9c9163cf4ec
```

Canonicalisation uses ascending complete dates, `YYYYMMDD`, followed by the six columns in the order above, comma-separated, six decimal places, ASCII, LF endings and no header.

Archive the original response separately. The BOJ warns that historical figures can be revised. [BOJ statistical notice](https://www.stat-search.boj.or.jp/ssi/docs/info/notice_en.html)

### Timing and data integrity

**INFERENCE — Mandatory implementation rules.**

1. Compute orders using the preceding completed Tokyo session.
2. Never use the execution day's high, low, closing quote or central rate to determine its entry.
3. Carry historical feature windows across splits. Reset account equity and risk state at each separately reported evaluation.
4. Skip incomplete signal observations and flag missing execution observations explicitly.
5. Never interpolate execution prices.
6. Preserve and report anomalous observations.

**VERIFIED.** I found four development dates where a published quote midpoint fell outside the reported transaction range. BOJ defines the range using actual reported trades and the endpoints using quotations. Consequently, using them as an ordinary exchange OHLC candle for perfect stop execution would be questionable. [BOJ methodology](https://www.boj.or.jp/statistics/outline/exp/exrateyen.htm)

## Position sizing and cost model

**INFERENCE — Freeze these constants.**

Let \(E\) be account equity in yen and \(C_t\) the preceding 17:00 rate.

\[
Q=1000\left\lfloor
\frac{0.005E}{1000(0.10C_t+0.020)}
\right\rfloor
\]

\(Q\) is USD position size.

For direction \(d\in\{-1,+1\}\),

\[
\text{Net P\&L}
=Q[d(C_{t+1}-O_{t+1})-0.020].
\]

A zero-sized order stays out.

**VERIFIED — Cost motivation.** OANDA's displayed USD/JPY spread was 1.4 pips. A yen-pair pip represents ¥0.01. OANDA also describes financing for positions held across its 17:00 New York cutoff.

[Pricing](https://www.oanda.com/us-en/trading/our-pricing/) · [Pip definition](https://www.oanda.com/us-en/skills-and-insights/education/introduction-trading/basics/what-is-a-pip/) · [Financing rules](https://www.oanda.com/us-en/trading/financing-fees/)

**INFERENCE.** Model 1.4 pips of spread and 0.3 pips of additional slippage per side. Treat this as a reproducible assumption, with four-pip sensitivity.

**VERIFIED — Counterevidence.** On 25 December 2026, BOJ published USD/JPY bid–ask spreads of three and fourteen pips at the two observation times. Crossing half of each spread would consume 8.5 pips before additional slippage. This is a holiday example outside the evaluation sample. [Original BOJ quotation sheet](https://www.boj.or.jp/en/statistics/market/forex/fxdaily/fxlist/fx261225.pdf)

Do not claim the baseline captures historical spread variation.

## Hypotheses and failure criteria

All thresholds below are **INFERENCE**, proposed for freezing now.

| Hypothesis | Pass criterion |
|---|---|
| H1. Complete strategy has positive net expectancy | Positive net return and lower 95% block-bootstrap bound above zero |
| H2. Most-traded information adds value | Positive improvement against both removal and midpoint, with positive lower confidence bound against midpoint |
| H3. Actual filter selects unusually useful days | Beats at least 950 of 999 matched placebos |
| H4. Risk controls work | No realised loss above 0.5%, drawdown below 6%, every risk-state transition correct |
| H5. Profit objective is attainable | At least half of calendar months reach +0.10% net |
| H6. Edge survives execution stress | Positive net result under four-pip costs |

Report each independently. H4 can pass while every profitability hypothesis fails.

### Exact placebo experiment

1. Obtain the candidate trades immediately before applying factor five.
2. Group candidates by execution year, long/short direction, number of agreeing votes and prior closing-price location.
3. Use three closing-location buckets:

\[
b=\operatorname{clip}\left(
\left\lfloor3\frac{C-L}{H-L}\right\rfloor,0,2
\right)
\]

4. Within every group, count the number \(k\) of trades the real factor admitted.
5. Randomly accept exactly \(k\) candidates without replacement.
6. Repeat 999 times.
7. Compare total net pips per eligible session, including zero-return abstentions.

Use Python `random.Random(20261227)`, sorted group keys and chronological candidate order. In each group use `sample(candidate_net_pips, k)`.

This diagnostic uses a constant one-unit shadow ledger, independent of account halts and compounding. The actual portfolio remains separately evaluated with risk controls.

**VERIFIED — Development feasibility.** This produced 118 groups, 85 containing both accepted and rejected candidates. Those mixed groups contained 1,932 observations.

**INFERENCE — Important limitation.** Matching controls several obvious confounders, but observations within a bucket may retain serial dependence or unobserved differences. Call the result an empirical placebo rank. Avoid presenting it as definitive causal proof or an exact permutation significance test.

[Permutation-test assumptions](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.permutation_test.html)

### Uncertainty and statistical power

Use a paired circular block bootstrap of daily differences, 20-session blocks, 4,999 resamples, seed `20261228`, percentile 95% interval. Include non-trading days as zeros.

[Circular block-bootstrap documentation](https://arch.readthedocs.io/en/stable/bootstrap/timeseries-bootstraps.html)

**VERIFIED — Development estimate.** The daily standard deviation of the difference between the real filter and midpoint filter was 15.03 pips.

**INFERENCE.** With approximately 1,470 test sessions, a simple independent-observation approximation for 80% power at two-sided 5% significance gives:

\[
\frac{(1.96+0.84)\times15.03}{\sqrt{1470}}
\approx1.10\text{ pips/session}.
\]

The observed development advantage of 0.163 pips/session is much smaller. Serial dependence can further weaken effective power. [NIST sample-size methodology](https://www.itl.nist.gov/div898/handbook/prc/section2/prc222.htm)

A six-year holdout may still be inconclusive. That is an important result to explain.

### Research budget

- One fixed directional strategy.
- Two disclosed development sizing versions, already examined.
- Five leave-one-factor-out variants.
- Cash, always-long, always-short, trend-only and midpoint benchmarks.
- One predeclared cost stress.
- One placebo family.
- One validation run.
- One locked-test run.
- **Zero additional parameter searches.**

Bug corrections require a written explanation, regression test and disclosure of which results were already visible. Never silently replace a failed hypothesis.

The motivation is the multiple-testing problem documented by [Harvey, Liu & Zhu](https://www.nber.org/system/files/working_papers/w20592/w20592.pdf).
