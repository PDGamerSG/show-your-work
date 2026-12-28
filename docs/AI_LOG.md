# AI use in TradeMaster

Claude Opus 5.6 and GPT-6.3 Astra helped research data sources, design the factors and statistical tests, write the Python and TypeScript code, and review the dashboard and documentation. OpenAI Codex checked the published results, added follow-up analyses and updated the documentation. The trading engine makes decisions using [fixed rules](../rules.toml). It does not call an AI model.

## What changed during development

| Area | What went wrong | What changed |
|---|---|---|
| Market selection | An early [dollar-yen experiment](research/market-choice.md) lost 1.4% over 2008–2017. | We dropped that design. Its use of 2017 overlaps the first year of the final test. |
| Risk limits | Crossing the 6% drawdown threshold twice could halve the same position twice. | We corrected the sizing rule so it applies the reduction once. |
| Factor data | Missing years could stretch Crowd’s three-year window to eight years. | We now skip the ranking if the 156 reports span more than 156 weeks and four days. |
| Statistical tests | The simulated alternatives for Storm were too easy to beat. Much of the apparent gain came from two months in 2008. | We withdrew the “Better than luck” verdict. |
| Dashboard | Some explanations misstated percentages or suggested impossible combinations of votes. | We checked the text against the underlying records and corrected it. The trades and balances stayed the same. |
| Look-ahead checks | The first test missed some deliberately introduced uses of future data. | We corrected the test. It detected both examples at all 226 dates checked. |
| Audit trail | A review showed that a hash-chained log (forged in 0.05 seconds) could be replaced in full. | We rejected the log as standalone proof of integrity. Verification needs a separately saved fingerprint. |

## Checks after the final test

- **2017 overlap.** Excluding 2017 from the saved daily returns lowered the annual average from +1.19% to +0.92%. The 95% interval still includes zero (−0.73% to +2.54%). This check uses the original positions, so it cannot recreate an unseen test.
- **Dollar exposure.** The [frozen report](../reports/final.md) attributed the peak to price changes alone. In two cases, closing an Australian dollar position had already pushed exposure above 75% at the previous prices. We published the [correction and calculations](../README.md#two-checks-after-the-result) separately and preserved the [original receipt](../final_receipt.json).

Two ideas came from my earlier project DealerWatch (October 2026). We checked generated explanations against their records and traced a single case from start to finish. No DealerWatch code was copied.
