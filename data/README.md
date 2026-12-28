# Data

All files were downloaded on 27 December 2026 and are committed so the project runs offline. Fingerprints are in `manifest.json`.

| File | What | Source and terms |
|---|---|---|
| `ecb_eurofxref_hist.csv` | Daily euro reference rates | Source: [ECB](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.zip). Unmodified. [Terms](https://www.ecb.europa.eu/services/using-our-site/disclaimer/html/index.en.html) |
| `ecb_deposit_facility_daily.csv` | ECB deposit rate | Source: [ECB](https://data-api.ecb.europa.eu/service/data/FM/D.U2.EUR.4F.KR.DFR.LEV?format=csvdata). Two columns kept. Same terms |
| `bis_policy_rates_daily_g10.csv` | Central-bank policy rates | Source: [BIS](https://data.bis.org/static/bulk/WS_CBPOL_csv_flat.zip). Ten currencies kept, reshaped. [Terms](https://data.bis.org/help/legal) |
| `bis_cpi_monthly_g10.csv` | Consumer prices | Source: [BIS](https://data.bis.org/static/bulk/WS_LONG_CPI_csv_flat.zip). Ten currencies kept, reshaped. Same terms |
| `cftc_cot_fx_futures_weekly.csv` | Trader positions in currency futures | Source: [US CFTC](https://www.cftc.gov/MarketReports/CommitmentsofTraders/HistoricalCompressed/index.htm). Seven currencies kept, plus the first fixing each report could be used. [Terms](https://www.cftc.gov/WebPolicy/index.htm) |

None of these organisations endorses this project. The ECB publishes its rates for information and discourages using them for transactions.

## Traps we handle

- ECB rates are units per euro. We turn them into dollars per unit.
- Australia and New Zealand publish consumer prices every quarter, copied across three months. Prices for month `m` are used only from the end of month `m+4`.
- The yen policy rate is blank from March 2001 to March 2006 and from April 2013 to September 2016, when Japan did not target a rate. We carry the last value forward and treat it as current.
- The euro policy rate changes meaning in September 2024, so we use the ECB deposit rate throughout.
- US consumer prices for October 2025 were never published. We carry September forward.
- Trader positions are measured on Tuesday and published on Friday, later when the US government shuts down. We use the publication date. Some 2013 and 2019 dates are inferred from the shutdown schedule.
- Consumer prices are one download made in December 2026, so they may hold later corrections and not the first printed figures. We could not check this. It can only touch Value.
