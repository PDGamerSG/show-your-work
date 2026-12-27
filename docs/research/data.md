# Data audit: which market can be reproduced offline from a public repo

Tested 27 Dec 2026, 23:20-23:35 IST. Labels: VERIFIED = I downloaded the file or opened the page (some terms pages were read through a page-reading tool, not word by word). SECONDARY = search snippet only. INFERENCE = my judgement. No strategy return, factor result or chart was computed. Price levels and one-day moves were inspected only for quality, and only to end-2022.

## 1. Answer
Use **G10 currencies**, priced from the **ECB euro reference rates**, with **BIS policy rates**, **BIS consumer prices** and **CFTC positioning**. It is the only option tested where price, carry, value and positioning files can all be committed. Every ETF price source tested fails on licence. India fails on licence too.

Honest weakness: one price a day, no open/high/low, and the ECB itself discourages trading on it. Call it a daily-fixing simulation, not an execution-grade backtest.

Sample: `data/raw/` (10 data files, 5.2 MB, README with URL, time, SHA-256, licence). Non-publishable downloads are in `../do_not_commit/`.

## 2. Forex sources (all VERIFIED unless marked)

| Source | URL that worked | Span, daily unless noted | Quality | May we commit it? |
|---|---|---|---|---|
| ECB reference rates | https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.zip | 1999-01-04 to 2026-12-24, 7,165 rows | 2005 on: 5,628 rows, no blanks in the 9 G10 columns, no duplicates, no weekends. 106 weekdays absent (3-6 a year: 1 Jan, Good Friday, Easter Monday, 1 May, 25-26 Dec). Longest gap 5 days. Single price | **Yes.** Cite ECB, reproduce accurately, declare changes. [terms](https://www.ecb.europa.eu/services/using-our-site/disclaimer/html/index.en.html) |
| Fed H.10 | https://www.federalreserve.gov/datadownload/Output.aspx?rel=H10&filetype=zip | EUR 1999, other G10 1971, to 2026-12-18 | 5,503 values since 2005; 227 "no data" days. Single noon New York price. Published weekly, so not live | **Yes.** Public domain, cite the Board. [terms](https://www.federalreserve.gov/disclaimer.htm), [about](https://www.federalreserve.gov/releases/h10/about.htm) |
| BIS policy rates | https://data.bis.org/static/bulk/WS_CBPOL_csv_flat.zip | G10 to 16-21 Dec 2026 | Two JPY holes, see traps | **Yes.** Cite BIS, imply no endorsement, no extra charge. [terms](https://data.bis.org/help/legal) |
| BIS consumer prices | https://data.bis.org/static/bulk/WS_LONG_CPI_csv_flat.zip | Monthly to 2026-11; AUD, NZD to 2026-09 | AUD and NZD are quarterly, see traps | **Yes**, same terms |
| BIS bilateral rates | https://data.bis.org/static/bulk/WS_XRU_csv_flat.zip | to 2026-12-21 | Coverage only checked. Not needed | **Yes**, same terms |
| BIS effective rates | https://data.bis.org/static/bulk/WS_EER_csv_flat.zip | Nominal daily from 1983 narrow, 1996 broad; real monthly only | Index with changing weights, not tradable | **Yes**, same terms |
| ECB deposit rate | https://data-api.ecb.europa.eu/service/data/FM/D.U2.EUR.4F.KR.DFR.LEV?format=csvdata | 1999-01-01 to 2026-12-27 | Complete | **Yes**, ECB terms |
| OECD 3-month rates | see sample README | Monthly 2003-01 (my start) to 2026-11 | GBP stops 2026-02. USD 2020-04 blank | **Unclear.** The terms page returned 403. Search snippets describe open reuse with attribution, plus possible third-party limits (SECONDARY) |
| OECD overnight rates | see sample README | Monthly to 2026-11 | SEK stops 2020-10 | **Unclear**, same |
| OECD consumer prices | same host, DF_PRICES_ALL | JPN stops 2021-06, AUS starts 2024-04, NZL absent, four areas stop 2025-12 | Worse than BIS | Do not use |
| Bank of England | https://www.bankofengland.co.uk/boeapps/database/_iadb-fromshowcolumns.asp?csv.x=yes&Datefrom=01/Jan/2005&Dateto=now&SeriesCodes=XUDLUSS,XUDLERS&CSVF=TN&UsingCodes=Y&VPD=Y&VFD=N | 2005-01-04 (my start) to 2026-12-23 | Works | **No** for spot FX: the database is under the Open Government Licence, but selected FX series are excluded and spot data belongs to LSEG. [terms](https://www.bankofengland.co.uk/legal) |
| FRED | https://fred.stlouisfed.org/graph/fredgraph.csv?id=DEXUSEU | 1999-01-04 to 2026-12-18 | Works with curl's own user agent, failed with "Mozilla/5.0" | **Avoid.** Terms bar storing, caching, republishing and machine-learning use. Take the same series from the Fed. [terms](https://fred.stlouisfed.org/legal/) |

Individual central-bank rate pages: only the ECB's was tested. BIS compiles the rest.

**Time of day.** ECB rates are a snapshot at about 14:15 CET (the current page says the consultation is normally around 14:10). They were published near 14:30 until 30 June 2016 and near 16:00 since. [2015 notice](https://www.ecb.europa.eu/press/pr/date/2015/html/pr151207.en.html), [current page](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html).

**Revisions.** H.10 says past releases are not revised. I found no ECB revision log and did not compare vintages. BIS gives current values, not first releases.

**Cross-check (2005-2022).** ECB-derived USD rates against Fed noon rates: median absolute gap 16-25 bp by currency, 99th percentile 110-144 bp, maximum 483 bp (AUD, 6 Oct 2008). Mean signed gap 0 to -2.4 bp. This fits a several-hour time difference, not a bad file.

## 3. ETFs and US indices

| Source | Result | May we commit it? |
|---|---|---|
| Yahoo chart endpoint `https://query1.finance.yahoo.com/v8/finance/chart/SPY?period1=0&period2=1798400000&interval=1d&events=div%2Csplit` | Worked for 13 ETFs. OHLC, volume, adjusted close, dividends, splits | **No.** Terms bar automated collection and redistribution without permission. [terms](https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html) |
| Stooq `https://stooq.com/q/d/l/?s=spy.us&i=d` | Returned a JavaScript bot check, no data. I did not bypass it | Unclear; terms text not readable |
| Nasdaq `api.nasdaq.com/api/quote/SPY/historical` | Failed twice (stream error, then timeout) | Not established |
| Cboe `https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv` (also VIX3M, SKEW) | VIX OHLC 1990-01-02 to 2026-12-24, no blanks. VIX3M from 2009-09-18 | **No.** Needs advance approval and a signed licence. [use of content](https://www.cboe.com/use_of_content/), [disclaimers](https://www.cboe.com/us_disclaimers/) |

First dates at Yahoo: SPY 1993-01, XLE 1998-12, QQQ 1999-03, IWM 2000-05, EFA 2001-08, TLT/IEF/LQD 2002-07, EEM 2003-04, VNQ 2004-09, GLD 2004-11, DBC 2006-02, HYG 2007-04. All reach 2026-12-24, with no missing sessions against SPY and no high/low inconsistencies.

So the ETF option has **better prices and an unusable licence**. All 13 are available from April 2007, 11 from late 2004. Trend, momentum, volatility and dividend yield are buildable; true value and positioning are weak. ETF costs would be a small half-spread plus commission; I did not source a figure. The only clean route is a script each judge runs, which breaks "offline" and can fail on the day. Adjusted closes also change after each dividend, so hashes would not stay stable.

## 4. India

| Source | Result | May we commit it? |
|---|---|---|
| NSE bhavcopy, new `https://nsearchives.nseindia.com/content/cm/BhavCopy_NSE_CM_0_0_0_20261224_F_0000.csv.zip`, old `.../content/historical/EQUITIES/2010/JAN/cm04JAN2010bhav.csv.zip` | Both work. One file per day | **No.** NSE claims sole ownership; subscribers may not redistribute except by agreement, and data may not go to virtual-trading or simulation platforms. [policy](https://nsearchives.nseindia.com/web/sites/default/files/inline-files/NSE_Data_Sharing%26Usage_Policy.pdf). Site terms page timed out |
| NIFTY index files `https://nsearchives.nseindia.com/content/indices/ind_close_all_24122026.csv` | Works; 3 Sep 2012 also worked. OHLC, P/E, P/B, yield | **No**, same |
| NSE history API | 503 | - |
| RBI reference rates https://www.rbi.org.in/scripts/ReferenceRateArchive.aspx | Page loads, but it is a form; no bulk file obtained | Accurate, unmodified reproduction with credit is allowed. [terms](https://www.rbi.org.in/Scripts/Disclaimer.aspx). Few currencies, so not useful here |

## 5. Positioning and unusual data

| Source | URL | Coverage | Licence and catch |
|---|---|---|---|
| CFTC legacy futures-only | https://www.cftc.gov/files/dea/history/deacot1986_2016.zip, then `deacot2017.zip` ... `deacot2026.zip` | Weekly to 2026-12-21. From 2005: 1,148 reports each for EUR, JPY, GBP, CHF, AUD, CAD; NZD 1,105 with 2005-06 gaps up to 133 days | **Yes**, public domain. [terms](https://www.cftc.gov/WebPolicy/index.htm). **No SEK or NOK contract in the set I mapped** |
| CFTC financial traders | https://www.cftc.gov/files/dea/history/fin_fut_txt_2006_2016.zip, `fut_fin_txt_2026.zip` | From 2006-06-13 | **Yes.** Shorter; legacy preferred |
| US policy uncertainty | https://www.policyuncertainty.com/media/All_Daily_Policy_Data.csv | 1985 to 2026-12-26 | **Yes**, CC BY 4.0. [terms](https://www.policyuncertainty.com/us_monthly.html). Last 30 days are revised daily |
| Geopolitical risk (GPR) | https://www.matteoiacoviello.com/gpr_files/data_gpr_daily_recent.xls | Daily 1985 to 2026-12-21; monthly country file to 2026-11, includes most G10 | **Yes**, CC BY. [terms](https://www.matteoiacoviello.com/gpr.htm). Updated Mondays |
| GDELT | api.gdeltproject.org | 429 on both tries | Unclear; terms not found |
| Google Trends | No official open file found; the endpoint tried gave 400 | - | Avoid: not reproducible |
| Weather (NOAA ONI) | https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt | 1950 to SON 2026 | Terms not checked. Weak link to G10 |
| Shipping (IMF PortWatch) | ArcGIS endpoint answered | Full span not checked | Unclear |
| NY Fed supply-chain index | https://www.newyorkfed.org/medialibrary/research/interactives/gscpi/downloads/gscpi_data.xlsx | Downloaded, not profiled | Not checked |

Bonus-factor choice: CFTC crowding is the stronger one, because it is per currency. GPR and policy uncertainty are single global series, so they can only scale risk. Neither is point-in-time: say so and lag them (GPR 8 days or more; policy uncertainty: test 1, 7 and 30 days).

## 6. Can the forex factors be built from 2005 to December 2026?

| Factor | Rule and safe lag | Verdict |
|---|---|---|
| Trend, momentum | From ECB fixings through day t, trade at the next fixing | Yes |
| Volatility | Close-to-close only. No ATR or range measures | Yes |
| Carry | BIS policy rate minus USD rate, lagged one business day | Yes, after two repairs |
| Value | Real rate = ln(USD per unit x foreign CPI / US CPI), minus its own 5-year average. CPI month m usable from the end of month m+4 | Yes. Prices from 1999 leave a full 5-year average by 2005 |
| Positioning | (Non-commercial long - short) / open interest, using `first_usable_ecb_fixing` | 7 currencies. Score SEK and NOK as neutral, not as missing-at-random |

**Carry timing.** For eight 2022 decisions I checked, BIS dates the change on the decision day or later: Fed 16 Mar 2022 appears on 17 Mar, RBA 3 May on 4 May, ECB 21 July on 27 July. One extra day is therefore safe.

**Policy rate against 3-month rate (2005-2022).** Mean gap -0.11 to +0.24 points, except Norway +0.50. Good for ranking, approximate for accrual. Accrue by calendar days, so weekends and holidays earn interest.

**Real forwards.** Policy differentials ignore the cross-currency basis. A snippet of Du, Tepper and Verdelhan reports an average absolute 3-month basis of 24 bp a year (SECONDARY). Run a haircut of 25 and 50 bp a year on carry (INFERENCE).

## 7. Execution price and cost

**Price.** Signal from fixing t, fill at fixing t+1. Never fill at t: the rate is published after its own snapshot.

**Useful second price.** Fed noon New York comes after the ECB's 16:00 CET publication on the same day. So "signal ECB t, fill Fed noon t" is time-consistent and uses an independent public-domain series. Run it as a robustness case, on days both exist (196 ECB days since 2005 have no Fed value).

**Published spreads (VERIFIED in the papers).**
- Ranaldo and Somogyi, JFE 2021, Table 1, Sept 2012-Dec 2019, average quoted full spread in bp: EURUSD 2.27, USDJPY 2.51, USDCAD 2.62, GBPUSD 2.66, USDCHF 3.11, AUDUSD 3.25, NZDUSD 3.95, USDSEK 6.00, USDNOK 6.85. [paper](https://olsendata.com/data_products/client_papers/papers/202012-RanaldoSomogyi-AssInfRskFxMkts.pdf)
- Menkhoff et al., Currency Momentum Strategies, Table A.1, averages to Jan 2010 from start dates between 1976 and 1999: EUR 5.0, GBP 7.0, CAD 7.6, JPY 12.1, AUD 12.9, NOK 13.4, SEK 14.9, CHF 16.1, NZD 22.2. They treat quoted spreads as too high and also test 75% and 50% of them. [paper](https://openaccess.city.ac.uk/id/eprint/3296/1/Currency%20Momentum%20Strategies.pdf)
- Karnaukh et al. find effective cost below quoted spread (SECONDARY). Hurst, Ooi and Pedersen use a cost table that I could not extract.

**Proposed one-way cost per unit of USD notional (INFERENCE, set above half the 2012-2019 quoted spread):** 2 bp for EUR, JPY, GBP, CAD, CHF; 3 bp for AUD, NZD; 5 bp for SEK, NOK. Double before 2010. Report 0x, 1x, 2x, 3x and the break-even cost. Retail traders may pay more.

**Weekends and stops.** There is no price between fixings, so a stop triggers at one fixing and fills at the next. A "maximum loss per trade" is a sizing target, not a guarantee. EUR/CHF had a log move of 0.156 (about 14%) between consecutive fixings on 15 Jan 2015. Show that day in the risk section and cap exposure per currency.

## 8. Traps
1. **AUD and NZD CPI look monthly but are quarterly values copied into three months.** The January cell is not known until about late April. A normal one-month lag leaks the future.
2. **JPY policy rate is absent 2001-03-19 to 2006-03-08 and 2013-04-04 to 2016-09-20.** Forward-fill the last target (0.15, then 0.05) and flag it, or use the OECD overnight rate if its licence is cleared.
3. **EUR policy rate switches definition** on 2024-09-18, from main refinancing to deposit rate. Use the ECB deposit rate for one consistent series, and test both.
4. **US CPI for October 2025 is blank.** Carry September forward; do not interpolate from November.
5. **CFTC data is Tuesday's, released Friday 15:30 Eastern**, after Friday's ECB fixing. Delays: 2013 shutdown, 2018-19 shutdown, 2023 ION incident, and 2025, when the 30 Sept report came out on 19 Nov. [notices](https://www.cftc.gov/MarketReports/CommitmentsofTraders/HistoricalSpecialAnnouncements/index.htm). The sample encodes them. Some 2013 and 2019 dates are inferred from the announced cadence; the default elsewhere is Tuesday + 7 days.
6. ECB quotes are units per euro. USD per AUD = USD column / AUD column. EUR itself = USD column. Inverting the wrong one flips every signal.
7. ECB file is newest-first, uses "N/A", and has a trailing empty column.
8. Bulk files grow daily. Commit the frozen copy and its hash; do not re-download in the run.
9. BIS weekend cells are blank for some currencies. Forward-fill, never backfill.
10. The files run to December 2026. Seal the test period before anyone plots them.

## 9. BUILD THIS (ranked)
| # | Item | Test that proves it | Hours | Why a judge cares |
|---|---|---|---|---|
| 1 | Frozen `data/` folder, manifest, `verify_data` command | Hash mismatch fails the run; the pipeline runs with the network off | 0.75 | Anyone can reproduce every number |
| 2 | Loader with one `available_from` date per value | Change all future values; past signals must not move | 1.5 | Proves no look-ahead |
| 3 | Quarterly-CPI and CFTC-delay rules | Unit tests: Q1 AUD CPI unusable in March; 30 Sept 2025 report unusable before 20 Nov 2025 | 0.75 | Specific, easy to explain live |
| 4 | Next-fixing fills, calendar-day carry, per-currency costs | Hand-worked three-day example including a weekend | 1 | Backtest quality |
| 5 | Cost sweep 0-3x, break-even cost, Fed-noon fill check | Same signals, only the fill or cost changes | 0.75 | Shows fragility honestly |
| 6 | CFTC crowding as the bonus factor, neutral for SEK and NOK | Ablation on the 7 covered currencies | 1 | Unusual public data, clean licence |

## 10. DO NOT BUILD
- ETF or NSE prices committed to a public repo, or VIX in any form.
- Anything read from FRED, Stooq, GDELT or Google Trends at run time.
- Candlesticks, ATR, intraday stops or volume signals on fixing data.
- BIS real effective rates as the value factor: index weights and values can be restated.
- A claim that fixings are executable prices, or that daily GPR and policy uncertainty are point-in-time.

## 11. Not established
OECD terms text; Stooq, GDELT and PortWatch terms; NSE site terms page; whether BIS CPI matches first releases; live retail spreads; the exact 2013 and some 2019 CFTC release dates.
