# What real trading firms do, and the small honest version for a one-day project

Written 27 Dec 2026. Labels: VERIFIED = I opened the source (some long pages were read through an extraction tool, the PDFs marked "text" were read directly). SECONDARY = snippet, trade press relaying, or third-party summary. INFERENCE = my reasoning.

## 0. The five findings that matter most

1. **Real firms separate four jobs: forecast, risk, cost, and permission to trade.** Renaissance's brochure names separate forecast, risk, cost and beta models. The "permission" job is a hard gate outside the model. Most student projects have only the forecast.
2. **The best-documented failures are control failures, not bad forecasts.** Knight, Citi, AXA Rosenberg, Two Sigma and Emkay all have a regulator document that names the missing control. Each one can be turned into an automated test in minutes. I call this the **disaster drill suite**. None of the rivals listed in COMMON.md shows it.
3. **Copying "pod shop" loss limits literally would be wrong for us.** A decent strategy (Sharpe 0.5, 10% volatility, checked daily for 3 years) falls 10% from its peak in about 83% of my simulations. A 5% to 7.5% stop would nearly always fire on a good strategy. Limits must be calibrated and their false-alarm rate shown.
4. **Firms get suspicious of profits that are too good, not only of losses.** Jane Street publicly describes a "fill-too-good" alert that stopped its order engine. This is cheap to copy and nearly unknown to judges.
5. **NSE closing prices changed meaning twice in 2026** (3 Aug and 7 Dec). Any NSE backtest that reaches into late 2026 and trades on "the close" crosses a data break. See section 2.

---

## 1. Firm by firm (public facts only)

### Renaissance Technologies
Source: Form ADV Part 2A dated 30 Mar 2020, text read. VERIFIED, but old; I could not open the 2026 version. https://d1e00ek4ebabms.cloudfront.net/production/uploaded-files/636807-5b1c4aad-0c19-41a8-ab5b-76d71cbff6b5.pdf
- Trades: liquid public equities and derivatives, global futures and forwards.
- Combining and sizing: decisions use forecast, risk, cost and beta models. Separate funds target low beta (0.4 or less for RIEF) or a volatility target. RIEF was expected to run at about 2.5 to 1 leverage.
- Overrides: computer-generated trades by default. Humans step in only in listed cases: risk looks much higher than the model thinks, data or parameter correction, or regulation.
- Change control: weekly meetings of senior staff from Research, Production Trading, Research Infrastructure and Data. They review the week's performance, system adjustments and proposed model changes.
- Not verified: the popular "right 50.75% of the time" line. The Senate statement returned an error. Do not quote it.

### Two Sigma
Source: SEC order, 16 Jan 2025, text read. VERIFIED. https://www.sec.gov/files/litigation/admin/2025/34-102207.pdf (I read the copy at lit-wc.aoshearman.com). Press release: https://www.sec.gov/newsroom/press-releases/2025-15
This is the clearest public description of idea-to-live at any quant firm (paras 11 to 19):
- Researchers ("modelers") build models. Engineers alone may update the live code file.
- New model gate, called "Productionalize a Model" (PAM): a white paper with objective, analytics and key metrics, then forms, then management review. Outcomes: approve, reject, or require changes.
- **A key test is correlation to existing models, which must be below a set threshold.**
- After approval, a separate portfolio management team decides whether and how to use it.
- Small changes use "Mini-PAM". If the expected performance change exceeds a "smallness" threshold, the full process applies.
- Hundreds of models in use; about 1,700 staff.
- What went wrong: section 4.

### AQR
Source: Form ADV Part 2A, text read. VERIFIED. https://olui2.fs.ml.com/Publish/Content/application/pdf/GWMOL/AQR.PDF
- Trades: long-short and long-only strategies across asset classes; absolute-return strategies aim for zero net beta.
- Process: broad set of signals (valuation, momentum, price, text), then signal construction, optimisation and trading approach. Model building has two steps: design a strategy for the idea, then produce testable implications.
- Governance: several investment committees monitor strategies. A best-execution committee oversees trading.
- Honest disclosure: coding and model errors can stay hidden for a long time, and fixing one can create another.
- Not found: a public number for its drawdown rule.

### Man AHL
- Trades: 800+ markets in momentum programmes. SECONDARY (man.com snippet).
- Idea to live: each signal needs a clear economic rationale and must pass identical thresholds, whether a human or AI proposed it. An Investment Committee reviews hypothesis, rationale and results. Technology teams do code review, unit and integration tests, scenario analysis. Every step is logged. VERIFIED https://www.man.com/insights/what-ai-can-do-for-alpha
- **Fewer than one in ten ideas pass test trading.** The first machine-learning model ran on the firm's own money for a year before clients. Position sizes are limited relative to average daily volume. A router chooses between internal algorithm, dealer algorithm and human desk. VERIFIED (trade press, some years old) https://www.risk.net/node/5368836
- Sizing research: scaling US equities by volatility moved Sharpe from 0.40 to between 0.48 and 0.51 (1927 to 2017). Effect on bonds, currencies and commodities was negligible. VERIFIED text https://people.duke.edu/~charvey/Research/Published_Papers/P135_The_impact_of.pdf
  - Evidence against: the gain is specific to risk assets, over a very long sample. A two-year test cannot confirm it.
- Stopping rules research: section 4b.

### Winton
VERIFIED https://www.winton.com/about
- Trend following plus multi-strategy, in thousands of listed and OTC instruments.
- Shared data, execution and operations processes speed the path from idea to live. Risk enters strategy design, position sizes and counterparty choice.
- Responsible-investment policy says the research process aims to reduce selection bias. SECONDARY https://www.winton.com/responsible-investment-policy

### Citadel
VERIFIED trade press, 2023 https://www.risk.net/node/7955800 (citadel.com refused access)
- A portfolio committee chaired by the chief risk officer gives each manager an annual volatility allocation, down to factor level.
- Limits: stress loss relative to volatility, concentration, funding, liquidity, minimum stock turnover. Equity books must be beta neutral.
- Exceptions go to senior leaders and come with conditions: drawdown limit plus "fundamental checking points".
- Risk group of 50+ people, described as separate from investing and reporting to the CEO. The reporting line is SECONDARY (citadel.com snippet).

### Millennium
All SECONDARY (WSJ and Bloomberg relayed by others). https://www.efinancialcareers.com/news/pratik-madhvani-glen-scheinberg
- Reported practice: capital halved after a 5% loss, team closed around 7% to 7.5%; one source says up to 10%. No official document found.
- Job adverts describe risk staff who set and monitor VaR, stress and scenario limits, apart from traders.

### D. E. Shaw
VERIFIED https://www.deshaw.com/what-we-do/investment-approach and https://deshaw.com/what-we-do/managing-risk
- Systematic, discretionary and hybrid strategies.
- Risk Committee (executives, chief risk officer, managing directors) evaluates risk and allocates capital among strategies.
- No public limits, sizing or loss-cutting numbers.

### BlackRock Systematic
VERIFIED text, Sept 2026 https://blackrock.com/gls-download/literature/whitepaper/alpha-reimagined-en.pdf
- More than 1,200 signals evaluated, up from three at the start.
- A signal advances only with **both** economic intuition and statistical robustness.
- Four stages: insight, scientific test, construction by risk budget and optimisation, then attribution that feeds back into research.
- Combination: weighted sum of signals into one score per security. SECONDARY (blackrock.com snippet).

### Bridgewater
VERIFIED but thin https://www.bridgewater.com/working-at-bridgewater/faqs
- Writes down cause-and-effect beliefs about economies, turns them into systematic rules, tests them, keeps human oversight.
- An Investment Committee oversees the process. SECONDARY.

### Jane Street
VERIFIED https://www.janestreet.com/tech-talks/production-engineering-when-trading-billions-of-dollars-a-day
- Trading firm and market maker. Teams build and monitor their own systems.
- Alerts fire on specific events and symptoms. Technical staff watch system health; traders watch market impact and profit.
- Does not trade unless it is being monitored.
- **"Fill-too-good" alarm**: too much profit suggests a broken price somewhere. In the sample incident an order engine halted itself within about a minute, and a "what changed" tool pointed at a recent release.

### Indian firms
- **Quadeye**: own capital, 100+ exchanges, research, engineering and trading as one team; loop of research, experiment, build, execute. VERIFIED https://www.quadeye.com/ . No public detail on limits.
- **Zerodha / Rainmatter**: a broker and an investor, not a quant fund. Its relevant public work is order warnings and a kill switch (section 5).
- Context from SEBI's August 2026 study, text read, VERIFIED https://www.sebi.gov.in/sebi_data/attachdocs/aug-2026/1787233506209.pdf
  - 87.7% of individual derivatives traders lost money in FY26; total net loss Rs 91,685 crore.
  - Costs equalled 35% of loss-makers' gross losses.
  - 99% of gross profit for proprietary firms and foreign investors came from "algo entities". Caveat: that label needs only one algorithmic order in the year.

### Who does what (pattern across firms, INFERENCE from the sources above)
| Role | Owns | May not |
|---|---|---|
| Researcher | hypothesis, memo, model | push to live |
| Developer | code, tests, release | change model parameters alone |
| Portfolio manager | which models get capital | approve own limit breach |
| Trader | execution, market oddities | override a hard block |
| Risk officer | limits, halt, re-enable | earn from the trade |
| Operations | reconciliation, records | edit trades silently |

For a solo builder these become **separate modules with one-way interfaces**. Do not claim to have separate people.

---

## 2. A realistic day

The sequence is a composite (INFERENCE). Anchors are sourced.

**NSE hours since 7 Dec 2026** (VERIFIED, public broadcaster and broker; NSE's own PDFs timed out):
- Continuous trading 09:15 to 15:30. Closing auction 15:30 to 15:40. Post-close session 15:50 to 16:00. Stock derivatives until 15:45.
- https://newsonair.gov.in/revised-cas-timings-fo-settlement-rules-to-take-effect-from-tomorrow/
- https://upstox.com/news/market-news/trading/nse-revises-closing-auction-market-timings-from-december-7-key-changes-traders-need-to-know/article-204585/
- From 3 Aug 2026 the auction was 20 minutes, 15:15 to 15:35. SECONDARY https://www.nseindia.com/static/products-services/closing-auction-session
- NSE's own page still showed the old window in search results. Do not copy it.
- **Impact on us (INFERENCE):** the official close of auction-eligible stocks is not one continuous series. Signals may use it, but fills should be at the next open, and the report should mention the break if the data crosses August 2026.

**US hours:** 09:30 to 16:00 ET with auctions at both ends. VERIFIED https://www.nyse.com/markets/hours-calendars

| IST | Step | Output | If it fails |
|---|---|---|---|
| 07:00 | Systems start; check yesterday's positions against broker and own ledger | reconciliation report | no new orders |
| 07:30 | Data checks: freshness, gaps, splits, outliers, second source | data certificate | name is frozen, exits only |
| 08:00 | Signal run with frozen version | factor scores, target | keep old target, alert |
| 08:20 | Risk run: loss at stop, exposure, stress, drawdown state | approved, cut, or refused | order never created |
| 08:40 | Human look at exceptions only | signed note | expires same day |
| 09:00 | Orders built from target minus holding | order list | duplicate check blocks |
| 09:15 | Open; execute in slices or auction | fills | pause if price outside band |
| Intraday | Monitor fills, slippage, profit too good or too bad | alerts | halt, cancel, keep hedges |
| 15:30 | Close and auction | final fills | |
| 16:15 | Three-way match: orders, fills, positions and cash | breaks list | must be zero or explained |
| 17:00 | Profit attribution: factor, cost, residual | daily note | large residual starts a review |
| 18:00 | Research, change requests, incident reviews | tickets | |

Useful public details:
- Jane Street describes about two hours of steps that must finish before the open, and light staff rechecks around planned events. VERIFIED (talk above).
- Renaissance reviews results and model changes weekly. VERIFIED.
- EU rules want alerts within five seconds of an event. VERIFIED, RTS 6 Art 16(5).

**Incident order that the cases teach:** stop new risk, keep risk-reducing orders allowed, freeze versions, compare with the last good state, then diagnose. Knight did the reverse: it debugged live and its rollback made things worse.

---

## 3. Documents, gates and the exact controls to copy

### 3a. Research memo and committee
From Two Sigma (white paper, correlation threshold, approve/reject/change), Man (rationale plus identical thresholds) and BlackRock (intuition plus robustness).
**Copy:** one card per factor with these fields: claim; why it should exist; who is on the losing side; data and its publication time; formula; expected sign fixed before testing; correlation with the other four; result; verdict; what would make us remove it. Include at least one **rejected** idea.

### 3b. Model validation: SR 11-7 is gone
- **SR 26-2 (17 Apr 2026) supersedes SR 11-7 and SR 21-8.** VERIFIED https://www.federalreserve.gov/supervisionreg/srletters/sr2602.htm ; guidance text read https://www.federalreserve.gov/supervisionreg/srletters/SR2602a1.pdf ; OCC version https://occ.treas.gov/news-issuances/bulletins/2026/bulletin-2026-13.html
- What it says: aimed mainly at banks above $30 billion; principles, not enforceable rules; generative and agentic AI are out of scope; plain rule-based processes with no statistical or financial theory are not "models".
- What it keeps: effective challenge by someone independent; conceptual soundness; outcomes analysis; ongoing monitoring; model inventory; documentation; limits when a model is used before validation.
- **Copy:** a one-page model card with purpose, not-for uses, assumptions, known limits, monitoring thresholds, and a challenger (the simplest rule that could replace us).
- **Judge value:** citing SR 11-7 as current in December 2026 is an error. Say "borrowed from SR 26-2", never "compliant with".

### 3c. Pre-trade and system controls
**SEC Rule 15c3-5** VERIFIED https://www.law.cornell.edu/cfr/text/17/240.15c3-5
- (c)(1)(i) pre-set capital limits, in aggregate. (c)(1)(ii) block wrong price or size, and duplicates.
- (c)(2) restricted names, authorised access, immediate execution reports.
- (d) controls under direct and exclusive control. (e) annual review and CEO certification.

**EU RTS 6 (2017/589)** VERIFIED, original text; I did not check later amendments. https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32017R0589
- Art 5(7) record every material change: when, who made it, who approved it, what it was.
- Art 7 test environment separate from production. Art 8 limited first deployment.
- Art 10 stress test at twice the busiest load of six months.
- Art 12 kill function. Art 13(9) and 17(3) reconciliation.
- Art 15 price collars, maximum value, volume and messages; repeated-execution throttle that stays off until a named person re-enables it; overrides temporary, exceptional, checked by risk.
- Art 17(4) position limits.

**FIA best practices, July 2024** VERIFIED text https://fia.org/sites/default/files/2024-07/FIA_WP_AUTOMATED%20TRADING%20RISK%20CONTROLS_FINAL_0.pdf
- No limit set means no order. Working orders count toward the position limit.
- Kill switch may still allow risk-reducing orders. A trader cannot override someone else's kill.
- Market-data reasonability: time since update, previous price, distance from average; block while investigating.

**SEBI retail algo framework**
- Base circular 4 Feb 2025; full application to all brokers from **1 Apr 2026** via the 30 Sep 2025 extension. VERIFIED text https://www.sebi.gov.in/sebi_data/attachdocs/sep-2025/1759232056254.pdf and https://taxguru.in/?p=990837
- Each algo order carries an identifier; exchanges can kill one specific algo; two-factor access; black-box providers need research-analyst registration and a research report, and must re-register if the logic changes. SECONDARY (third-party summary of the circular) https://groups.google.com/g/secmarkupdates/c/5rIMqAiiKYc
- Up to 10 orders per second without registration; static IP; unregistered client algos get a generic ID. VERIFIED at broker level https://zerodha.com/z-connect/wp-json/wp/v2/posts/412673 . Minor conflict: Zerodha says per segment per exchange, another source says per exchange.
- An NSE circular of 30 Apr 2026 (NSE/INVG/73992) covers "Client Direct API". SECONDARY; not opened.
- **For us:** no live orders, so none of this applies legally. Borrow the strategy ID, the per-strategy kill and "changed logic means a new ID".

**SEC marketing rule on backtests** VERIFIED https://www.law.cornell.edu/cfr/text/17/275.206(4)-1
- Backtests and targets are "hypothetical performance": give criteria, assumptions, risks and limits. Gross results need net results with equal prominence.
- **Copy:** label every chart "hypothetical, after costs" and show gross beside net.

### 3d. Copyable control list
| # | Control | Rule for us | Origin |
|---|---|---|---|
| C1 | Limit must exist | missing limit = refuse | FIA |
| C2 | Order value cap | value <= cap % of equity, hard | 15c3-5, Citi |
| C3 | Whole-batch cap | sum of new orders <= cap, hard | Citi |
| C4 | Price collar | fill price within band of reference | RTS 6 Art 15 |
| C5 | Duplicate check | same date, symbol, side, strategy ID once | 15c3-5, Knight |
| C6 | Exposure including pending | holdings + open orders <= limit | FIA, Knight |
| C7 | Liquidity | quantity <= x% of 20-day volume | Man AHL |
| C8 | Data gate | fresh, complete, plausible | FIA, 2010 |
| C9 | Version gate | running config hash = approved hash | Two Sigma, Knight |
| C10 | Latched halt | stays off; exits allowed | RTS 6, FIA |
| C11 | Two-book match | orders, fills, cash agree | RTS 6, Knight |
| C12 | Override record | who, why, expiry | RTS 6 Art 15(6) |

---

## 4. Famous failures and the one control each teaches

| Event | Documented facts | Missing control | Our drill |
|---|---|---|---|
| **Knight, 1 Aug 2012** | New code missed on 1 of 8 servers; an old flag was reused; 212 parent orders became 4 million executions in about 45 minutes; loss over $460m. 97 internal emails before the open mentioned the error and were not acted on. Rolling back the 7 good servers made it worse. | Compare orders out with orders in; aggregate limit tied to the order gate; second reviewer; halt procedure | Replay one order 1,000 times. Expect 1 accepted, 999 refused |
| **Citi, 2 May 2022** | Meant $58m; value typed in the quantity field made $444bn. 711 warnings, only 18 visible, soft ones clicked through. $1.4bn sold. No hard basket limit, although New York had one since 2013. | Hard block on the total; few, readable warnings | Swap value and quantity. Expect hard refusal with **one** reason |
| **Emkay / NSE, 5 Oct 2012** | Rs 17 lakh value entered as 17 lakh units, about Rs 980 crore; about Rs 650 crore hit the market; Nifty fell about 920 points. SEBI alleged missing order-limit controls at the exchange. | Same, at more than one layer | Same drill, Indian example |
| **AXA Rosenberg, 2007 to 2010** | Code error switched off a key risk component from Apr 2007; found June 2009, hidden; $217m investor losses; blamed on volatility. | Test that risk terms change the output; disclose errors | Turn off the stop or volatility term. A test must fail |
| **Two Sigma, 2019 to 2023** | Known open write access to live parameters; 14 models changed without approval; some funds gained $400m+, others lost about $165m; $90m penalties. A ticket system existed but nobody reviewed tickets. | Parameters are code: approve, hash, monitor | Change one weight. Engine must refuse to run |
| **LTCM, 1998** | Leverage 28 to 1 at end 1997; August loss $1.8bn; capital fell from $4.1bn to $2.3bn. Trades were diversified by market, not by strategy; correlations rose together. | Stress with all correlations at 1; leverage cap | Every position hits its stop at once. Loss must stay under the cap |
| **Quant crisis, Aug 2007** | Losses in the week of 6 Aug consistent with fast unwinding of similar portfolios; stop-loss and deleveraging rules spread it; strong rebound on 10 Aug. | Crowding awareness; staged cuts | Compare "sell all at stop" with "halve first" on a fall-and-rebound path |
| **Flash crash, 6 May 2010** | Sell program for 75,000 E-mini contracts at 9% of volume, ignoring price and time; 20,000+ trades more than 60% away from prior prices; a 5-second pause helped. | Price-aware execution; pause; volume is not liquidity | Feed a -60% bar. Expect no new entry and a visible pause |

Sources, all VERIFIED unless noted:
- Knight, text https://www.sec.gov/files/litigation/admin/2013/34-70694.pdf
- Citi, text https://fca.org.uk/publication/final-notices/citigroup-global-markets-limited-2024.pdf
- Emkay/NSE, text (allegations and NSE's defence) https://www.sebi.gov.in/sebi_data/attachdocs/1412947246897.pdf
- AXA https://www.sec.gov/news/press/2011/2011-37.htm
- LTCM https://www.cftc.gov/sites/default/files/tm/tmhedgefundreport.htm
- 2007 https://web.mit.edu/Alo/www/Papers/august07.html and https://web.mit.edu/Alo/www/Papers/august07b.html
- 2010, text https://www.sec.gov/news/studies/2010/marketevents-report.pdf

**A tension to state openly:** in 2010 the price moves that tripped data checks were real, and many firms pausing together drained liquidity. So a data gate should mean "no new risk", not "sell" and not "delete the bar".

### 4b. How firms stop losing strategies, and the evidence against naive stops
- Man Group simulation (10 years, Sharpe 0.5, 10% volatility): chance of a drawdown of at least 10%, 20%, 30%, 40% is 97.1%, 43.0%, 9.9%, 1.5%. VERIFIED https://www.man.com/insights/youre-fired
- If skill never changes, a total-return rule separates good from bad better. If good strategies can go bad, a drawdown rule checked monthly gives a better result per replacement. Same source.
- My check, pure Python, normal returns, 10% volatility: 10-year monthly result 97.1%, 44.1%, 10.2%, which matches Man closely. At a horizon like ours (3 years, checked daily, 4,000 paths):

| True Sharpe | falls 5% | falls 10% | falls 15% | falls 20% |
|---|---|---|---|---|
| 0 (no skill) | 100% | 94% | 66% | 38% |
| 0.5 | 100% | 83% | 41% | 17% |
| 1.0 | 99.8% | 65% | 19% | 5% |

Reading: a drawdown stop protects capital. It is a weak skill detector. Real returns have fat tails and clustering, so true rates are likely worse. Scale the levels with your own volatility (10% here means one year of volatility).

---

## 5. How platforms explain a decision today, and the gap

| Platform | What the user sees | Limit |
|---|---|---|
| Zerodha Nudge | Warnings in the order window: illiquid, trade-to-trade, insolvency, split and others. VERIFIED https://support.zerodha.com/category/trading-and-markets/alerts-and-nudges/nudges/articles/what-is-nudge | About the stock, not about why now or how much |
| Zerodha Kill Switch | Turns off a segment for 12 hours. VERIFIED https://zerodha.com/z-connect/nudge/introducing-kill-switch | Started by the user; positions must be closed first |
| Robinhood Cortex Digests | Plain-English summary of why a stock may be moving. VERIFIED https://robinhood.com/gb/en/learn/articles/cortex-digests-is-here | Explains the market, not a decision; says it is not advice |
| QuantConnect Insight | Direction, size, confidence, weight, period, source model, free-text tag. VERIFIED https://www.quantconnect.com/docs/v2/writing-algorithms/algorithm-framework/alpha/key-concepts | No required reason field |
| Composer | If/else logic is visible. SECONDARY https://help.composer.trade/article/214-6-how-composer-symphonies-work | I found no per-trade reason page |
| Bloomberg PORT | Allocation, selection and factor attribution; AI commentary since Sept 2025. SECONDARY (bloomberg.com snippet) | After the fact, portfolio level, professional price |

**Missing in what I could find (INFERENCE; not proof that nobody does it):**
1. Why STAY OUT. Refusals are rarely shown or scored.
2. What would have changed the decision.
3. Which limit set the size.
4. The planned loss beside the actual loss afterwards.
5. Proof that the shown reason is the real cause, not a story written later.
6. What the system could not know at that time.

Point 5 is the strongest for us. An explanation is honest if replaying the stored inputs gives the same decision, and if the stated "flip" really flips it.

---

## 6. Real practice to our small version

| Real practice | Honest small version | Say plainly |
|---|---|---|
| Two Sigma PAM white paper | 5 factor cards plus 1 rejected idea | written by one person |
| Correlation threshold | 5x5 correlation table, limit set before testing | small sample |
| Independent validation | challenger rule, plus a second-model review of the code | an AI reviewer is not independent validation |
| Risk separate from research | `risk_gate` never sees factor scores | module separation, not people |
| Pre-trade hard blocks | pure function returning allow, cut or refuse plus code | simulated orders |
| Release control | hash of config and data in every output | no real deployment |
| Test trading | locked holdout, optional paper replay | not live evidence |
| Drop-copy reconciliation | second ledger computed another way | same data source |
| Factor attribution | contributions that sum exactly | explains, does not prove cause |
| Daily volatility allocation | risk budget per trade and volatility cap | |
| Pod drawdown ladder | calibrated two-step ladder, latched | can cut a good strategy |
| Incident review | drills with pass or fail output | staged faults |
| Model inventory | one-page model card | "borrowed from", not "compliant" |

---

# BUILD THIS (ranked)

Hours are for one person with coding agents and include tests. Items 1 to 6 total about 5.75 hours. Stop there if the core backtest is late. **Core data, backtest and costs come first; nothing here replaces them.** All numeric limits below are my proposals, to be fixed before the holdout is opened.

**1. Risk gate as a separate pure function (1.25 h)**
- Rule: `gate(order, account, limits, data_status) -> ALLOW | CUT | REFUSE, code`. Implements C1 to C8.
- Size: `qty = floor(min(risk, cap, liquidity, cash))`, where `risk = equity * r / (entry - stop + round-trip cost per unit)` for a long trade. Store which term was smallest.
- Proof: one test per code; a random-order test showing no accepted order breaks a limit; exits always pass a halt.
- Judge: risk management 15 points, and easy to explain in the call.

**2. Disaster drills (1.0 h)**
- `make drills` runs 6 faults: Knight duplicate, Citi/Emkay field swap, AXA silent risk term, Two Sigma edited weight, LTCM all stops together, flash-crash bar.
- Output per line: event, fault injected, control that fired, loss without the control, loss with it. Compute both; do not type them in.
- Proof: each drill must **fail** when its control is switched off.
- Judge: memorable in the video, real history, and evidence that controls work. Strongest differentiator here.

**3. Decision passport for every day, including STAY OUT (1.5 h)**
- Fields: date data was known, five scores, `contribution_k = weight_k * score_k`, total, threshold, action, binding limit, planned loss, config hash.
- Flip line: `needed change in score_k = (threshold - total) / weight_k`. If outside the allowed score range, print "this factor alone could not change it".
- If the engine is a vote rather than a weighted sum, flip each vote and rerun instead.
- Proof: contributions sum to total within 1e-9; replay gives the same action for every day; applying the stated flip changes the action.
- Judge: directly answers "the reason for each trade" in the 25-point section.

**4. Frozen version stamp and change rule (0.5 h)**
- `hash = SHA-256(config + data file + git commit)`. The final test refuses to run if the hash differs from the approved one. Any change creates a new ID and a line in `CHANGES.md`: what, why, effect.
- Proof: change one weight; the run stops.
- Judge: honest testing. It also makes the live-change call a strength: change, re-approve, rerun, show the difference.
- Limit: a hash shows that something changed. It does not prove nobody looked at the holdout.

**5. Two-book reconciliation (0.75 h)**
- Book A: event ledger of fills, fees and cash. Book B: daily holdings times price change, minus costs.
- Rule: `abs(equity_A - equity_B) < 0.01` currency unit every day.
- Proof: remove one fee from A; the check names the date and amount.
- Judge: backtest quality. It catches the most common backtest bugs.

**6. Calibrated loss ladder (0.75 h)**
- Block-bootstrap development returns (20-day blocks, 2,000 paths). Step 1, halve size at the 80th percentile of maximum drawdown. Step 2, go flat at the smaller of the 95th percentile and the overall loss cap. No new entries after step 2.
- Fix the restart rule in advance. In a backtest a "human decision" to restart is hindsight.
- Show the false-alarm rate, and the result with and without the ladder.
- Proof: synthetic path crosses both steps once; the halt stays latched.
- Evidence against: may lower return, and 2007 shows stops can sell just before a rebound.

**7. Factor cards, correlation table, one rejected idea (0.75 h)**
- Rule: expected sign written before the test; flag pairs with absolute correlation above 0.7.
- Judge: "each with a reason". Overlaps with factor removal, so keep it to one page.

**8. Too-good alarm (0.25 h)**
- Flag any day with profit above 5 trailing standard deviations, and any backtest with Sharpe above 3. The action is "check for look-ahead or bad price", not "celebrate".
- Proof: leak tomorrow's return into a factor; the alarm fires.
- Limit: a small leak will not trip it. It is a smoke alarm, not a leak test.

**9. One-screen day timeline (1.0 h, only if ahead)**
- Data, signal, risk, order, fill, match, attribution, each with a tick or a stop, for a chosen historical day. Reuses items 1, 3 and 5.

**10. One-page model card (0.25 h)**
- Purpose, not for, assumptions, limits, monitoring, challenger result, "hypothetical, after costs", omissions. Cite SR 26-2 as inspiration.

**Demo script idea (45 seconds):** show one BUY and one STAY OUT passport; run the drills; change one weight and show the engine refuse; re-approve and rerun.

**Pitch line that is safe:** "Large firms lost hundreds of millions through missing checks, not bad forecasts. We replay those failures against our own system."

# DO NOT BUILD

1. **Live or paper broker connection.** The brief wants historical data. It adds exchange rules, keys and failure points.
2. **"SEBI / SEC / MiFID compliant" claims.** None apply to a simulation. Say "borrowed from".
3. **SR 11-7 as current guidance.** Replaced on 17 Apr 2026.
4. **A copied 5% / 7.5% pod stop.** Unofficial numbers, built for hedged multi-team firms, and they would trip on most good strategies here.
5. **Multi-agent "investment committee" chat.** Theatre unless it changes a measured result. No agent voices posing as risk officers.
6. **LLM-written reasons after the trade.** They can disagree with the real cause. Use the stored numbers and a fixed template.
7. **Hundreds of signals or an optimiser.** The brief says five factors. More search means more luck.
8. **Smart order routing, slicing, tick data.** Pointless with daily bars. A price and volume cap is enough.
9. **VaR as the headline risk number.** LTCM shows why. Use planned loss at stop plus the all-stops-at-once loss.
10. **Long warning lists.** Citi's trader saw 711. Show one reason, the binding one.
11. **Role-based logins and approval screens.** One person built this. A hash and a change log are honest.
12. **Unverified folklore:** Renaissance's hit rate, Medallion returns, Citadel or Millennium internals beyond the labelled reports.

# What I could not verify
- Original text of SEBI's Feb 2025 circular and NSE's implementation PDFs (page empty or timed out).
- Any 2026 brochure for Renaissance, Citadel, Millennium, D. E. Shaw or Bridgewater.
- Official loss limits at any multi-manager firm.
- Later amendments to RTS 6.
- NSE's own circular for the 7 Dec 2026 timings; two news sources agree on the cash-market hours.
- Whether any commercial platform already offers flip-style explanations for trades.
