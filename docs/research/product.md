# How the dashboard explains uncertainty

The Lineup asks readers to identify a real factor among five simulated alternatives. A correct guess alone tells us little. The statistical test uses all 999 alternatives. See the [classroom exercise](learning.md) for examples and limitations.

## 1. Why show uncertainty?

These notes date from 27 December 2026. V marks a source we read, S marks secondary evidence and I marks our interpretation.

- 888 Quantopian strategies: backtest Sharpe said almost nothing about later results (R² below 0.025). More backtesting went with a bigger gap. (V, abstract) [Wiecki et al.](https://quantopian-archive.netlify.app/forum/threads/q-paper-all-that-glitters-is-not-gold-comparing-backtest-and-out-of-sample-performance-on-a-large-cohort-of-trading-algorithms)
- SEBI: 93% of over 1 crore individual F&O traders lost money in FY22-FY24, about Rs 1.8 lakh crore in total. About 91% lost in FY25. (S) [FY22-24](https://taxguru.in/sebi/sebi-study-shows-93-percent-individual-fo-traders-incur-losses.html), [FY25](https://moneylife.in/article/91-percentage-of-retail-traders-lost-money-in-derivatives-losses-in-fo-surged-41-percentage-to-rs105-lakh-crore-in-fy25-sebi-study/77613.html)
- SEBI's 2025 survey: 36% of investors have moderate or high market knowledge. (S) [Moneylife](https://moneylife.in/article/just-1-in-10-indian-households-invests-in-stocks-finfluencers-driving-retail-trends-sebi-survey/78471.html)

## 2. Classroom use

### Requirements

| Place | Finding | Label |
|---|---|---|
| US | 39 states require a personal-finance course to graduate, up 4 since 2024. 22 require economics, down 4. | V [CEE 2026](https://www.councilforeconed.org/wp-content/uploads/2026-Survey-of-the-States-printable.pdf) |
| US, stricter count | 30 states require a standalone course. Some are still rolling out. Quote both numbers and say why they differ. | V [NGPF](https://www.ngpf.org/blog/advocacy/how-many-states-require-students-to-take-a-personal-finance-course-for-high-school-graduation/) |
| US finance standards | Grade 12 covers comparing performance with a benchmark such as the S&P 500 (12-13) and automated trading platforms (12-10). Grade 8 covers diversification (8-5). | V [2021 National Standards](https://www.councilforeconed.org/wp-content/uploads/2021/10/2021-National-Standards-for-Personal-Financial-Education.pdf) |
| US maths standards | HSS-IC.A.2: decide whether a model fits results, for example by simulation. HSS-IC.B.5: use simulation to judge whether a difference is significant. B.6: evaluate reports based on data. | V [Common Core](https://learning.ccsso.org/wp-content/uploads/2022/11/ADA-Compliant-Math-Standards.pdf) |
| India | New NCERT Class 9 Social Science book has "Managing Your Personal Finances", covering shares, mutual funds, and risk against return. A chapter in a book does not mean every school teaches it. | V [Outlook Money](https://www.outlookmoney.com/personal-finance/childrens-day-2026-how-ncert-is-bringing-financial-literacy-into-classrooms); caveat S [Policy Edge](https://www.policyedge.in/p/inquiry-insights-ncert-class-9-financial-literacy-from-school-reach-to-learning-outcomes) |
| El Salvador | From 2026 the bachillerato adds "Finanzas y Economía" (second year, includes bitcoin and blockchain) and a computing course with AI and data analysis. The ministry programme file did not open, so I could not check its units. | V press [elsalvador.com](https://www.elsalvador.com/noticias/nacional/inteligencia-artificial-bachillerato-escuelas/1259508/2026/) |
| Elsewhere | PISA 2022: 20 systems tested; about one in five students lacks basic financial literacy. The OECD advises making it compulsory. | S [OECD](https://www.oecd.org/education/pisa-2022-results-volume-iv_5a849c2a-en) |

### Does simulated trading teach anything?

- **For:** a randomised study (704 undergraduates, 488 completers) found a 20-round trading simulation raised financial knowledge by 0.25-0.30 SD after two weeks, and about 0.5 SD with short warnings on overtrading and herding. Working paper, university students, two-week follow-up. (V) [Iannotta et al. 2026](https://download.uni-mainz.de/RePEc/pdf/Discussion_Paper_2603.pdf)
- **Against:** in that study the better version also increased revealed risk-taking. In an earlier lab study, letting people sample simulated outcomes raised the share they put in the risky fund. (S) [Kaufmann et al. 2013](https://pubsonline.informs.org/doi/references/10.1287/mnsc.1120.1607)
- **Design rule (I):** score the student's reasoning, never the profit.

### What transfers to education products

| Part here | Education version | Strength |
|---|---|---|
| Evidence receipt for every decision | "Why did the tutor recommend fractions again?" with the answers that led to it | **Strong** |
| Append-only decision log | Teacher and parent can replay any recommendation | **Strong** |
| STAY OUT | "Not enough evidence about this student yet" | **Strong**, and rarely shown |
| Human override with a reason | Teacher overrules the AI. Both choices are kept. | **Strong** |
| Real against placebo | Does this hint help more than any hint of the same length? | **Medium**: the idea transfers, the method does not. Education needs random assignment. |
| Factor removal | Which signals does the recommender really need? | Medium |
| Counterfactual | "Two more correct answers would move you on" | Medium: can be gamed |
| Stops, sizing, profit target | None worth claiming | **Weak** |

**Regulatory hook:** EU AI Act Annex III lists AI that evaluates learning outcomes or steers learning as high-risk. Article 12 requires automatic event logs. Article 14 covers awareness of over-reliance and the ability to disregard the output. (V) [Annex III](https://artificialintelligenceact.eu/annex/3/), [Art. 12](https://artificialintelligenceact.eu/article/12/), [Art. 14](https://artificialintelligenceact.eu/article/14/). High-risk duties for Annex III systems now start 2 Dec 2027. (S) [Parliament](https://www.europarl.europa.eu/legislative-train/package-digital-package/file-digital-omnibus-on-ai)

### Weak links to admit

1. You can replay a market. You cannot replay a child under a different lesson. Past-data tests do not prove a teaching method works.
2. Trading is a poor fit for young children. Aim at grades 9-12, and at chance and evidence rather than stock picking.
3. Voting factors suit a yes/no trade. A student's understanding is not a vote.
4. No classroom has used this. Do not claim learning gains.
5. A trading demo can look like promoting speculation to minors. Use old data, no leaderboard, no confetti.

---

## 3. Reproducibility and scope

### Integration surface (I)

- **In:** a daily price file, a frozen config file, a cost table.
- **Out:** one JSON decision record per day, a metrics file, a static HTML replay.
- **Calls:** `decide(date, config)` and `replay(date)`. The same inputs give the same output.
- **Not included:** broker connection, client data, order routing.

**Decision record:** run id, code commit, config hash, data hash, data cut-off, five raw factor values, five votes, weights, score, thresholds, risk checks passed or failed, final action, size, stop, one-sentence reason, nearest flip, override (who, when, why), previous record's hash. A hash chain shows that a record was altered. It does not prove the first record was true.

- US bank regulators issued new model-risk guidance on 17 Apr 2026 (SR 26-2). It is for banks; I read only its opening section. (V, partial) [SR 26-2](https://www.federalreserve.gov/supervisionreg/srletters/SR2602.htm)
- The SEC's Knight Capital order: a faulty router sent millions of orders in 45 minutes and cost over $460 million. A good one-line case for a kill switch. (V, saved copy) [SEC order](https://www.sec.gov/files/litigation/admin/2013/34-70694.pdf)

### India

| Rule | Meaning here | Label |
|---|---|---|
| Retail algo circular, 4 Feb 2025 | White box means logic is disclosed and replicable. Black-box providers must register as Research Analysts and keep a research report per algo. All algo orders carry an exchange ID. | V [SEBI PDF](https://www.sebi.gov.in/sebi_data/attachdocs/feb-2025/1738665456458.pdf) |
| Same, self-built algos | Register only above an orders-per-second threshold. May be used for self, spouse, dependent children and dependent parents, not other investors. | V [text](https://taxguru.in/sebi/sebi-circular-safer-participation-retail-investors-algorithmic-trading.html) |
| Start date | Extended, with full effect from 1 Apr 2026 | S [Business Standard](https://www.business-standard.com/markets/news/sebi-extends-retail-algo-trading-framework-rollout-to-2026-125093000956_1.html) |
| Research Analyst Regulations (to 10 Oct 2026) | A person who, **for consideration**, is in the business of research services. These include buy/sell/hold calls, stop-loss targets, model portfolios and trading calls, even to the general public. "Consideration" includes non-cash benefit. AI use must be disclosed to clients. | V [SEBI PDF](https://www.sebi.gov.in/sebi_data/attachdocs/oct-2026/1792127227860.pdf) |
| Same, exclusions | Comments on general trends and discussion of broad indices are not a "research report". A buy or sell call on an index product is still a call. | V; last sentence I |
| Investment Adviser Regulations (to 25 Nov 2025) | Covers advice for consideration. Advice through widely available public media is carved out. Do not rely on that for personalised software. | V [SEBI PDF](https://www.sebi.gov.in/sebi_data/attachdocs/aug-2026/1785912187595.pdf); last sentence I |
| Price data for education | 30-day lag for sharing and use, effective 1 Jul 2026 | V [TaxGuru](https://taxguru.in/sebi/norms-sharing-usage-price-data-educational-purposes.html) |

**Action:** if the product is Indian, end the displayed data at least 30 days ago (on or before 27 Nov 2026). Whether the rule binds a student project is unclear to me. Following it costs nothing. (I)

### United States

- An adviser is someone who, for compensation, is in the business of advising others about securities. Publishers of genuine, general, regular publications are excluded. (V) [15 USC 80b-2](https://www.law.cornell.edu/uscode/text/15/80b-2)
- *Lowe v. SEC* (1985) applied that to newsletters. I found no case that settles it for signal software. (S) [Cornell](https://www.law.cornell.edu/supremecourt/text/472/181)
- The SEC has fined advisers for showing hypothetical performance to the general public without suitable policies. (S) [GT Law](https://gtlaw.com/en/insights/2024/8/sec-cracks-down-on-marketing-rule-violations-takeaways-for-investment-advisers)

### Presenting it as research software

Do: replay the past only; date every screen; put costs and worst fall beside every return; publish the rules; keep one line on every page: *"Historical research. Not advice. No live signals."*
Do not: show "today's signal"; ask for income, goals or risk appetite; offer alerts; say "recommended"; sell access.
A disclaimer does not cancel what the software does. Removing the live signal does more than any wording. (I; not legal advice)

---

## 4. Explaining the result

### Evidence by pattern

| Pattern | Evidence | Decision |
|---|---|---|
| Decision waterfall | Two experiments, 546 people: plain bars did as well as waterfalls, even on what waterfalls are built to show. Force plots seemed worse. (V, abstract) [Collaris 2026](https://www.projects.science.uu.nl/ics-vig/uploads/Bibtex/collaris2026evaluating.pdf) | **Use five plain bars**, not a waterfall |
| Clear explanation and trust | The better non-experts understood biased models, the less they trusted them. (V) [Kaufman 2025](https://arxiv.org/pdf/2508.00140) | Aim for correct doubt, not trust |
| Counterfactual | People find them more satisfying, but understanding does not reliably improve. (S) [study](https://pubmed.ncbi.nlm.nih.gov/36964302/). They can also skew beliefs about cause. (S) [study](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9768678/) | Use one line, captioned "This changes our rule's answer, not the market" |
| Guess before reveal | 199 people: making users think first reduced over-reliance on AI more than plain explanations. Users liked it less, and it helped keen thinkers most. (S, abstract) [Buçinca 2021](https://arxiv.org/abs/2102.09692) | Use it once, in the Lineup |
| Lineup of real among fakes | A valid visual test in statistics, already used in teaching. (V) [Loy](https://arxiv.org/pdf/2006.11345); (S) [Buja 2009](https://friendly.github.io/6135/papers/Buja-etal-2009.pdf) | **Centrepiece** |
| Telling real from random | With instant feedback, people could tell real returns from shuffled ones. (V, abstract) [Hasanhodzic, Lo, Viola](https://arxiv.org/abs/1002.4592) | Naive shuffles leave visible clues. Match the fakes. |
| Uncertainty as dots | Quantile dot plots cut the spread of people's estimates by about 1.15 times against density plots. (V) [Kay 2016](https://idl.uw.edu/papers/when-ish-is-my-bus). No single chart wins for decisions. (S) [Kale](https://idl.uw.edu/papers/effect-size-judgments) | 20 dots: "of 20 trades like this, 11 made money", with the real count beside it |
| Game rewards | Points gave 39% more trades (V) [OSC](https://www.osc.ca/sites/default/files/2022-11/sn_20221117_11-796_gamification-report.pdf). Push notifications and prize draws gave 11-12% more (V) [FCA](https://www.fca.org.uk/publication/research-notes/research-note-digital-engagement-practices-trading-apps-experiment.pdf) | No points, streaks, confetti or leaderboard |
| Replay one day | No direct study found | Use it: it matches how the decision was made (I) |

### Honest benchmark strip

Always show four rows, same dates, same costs: **this system / buy and hold / same time in the market, no skill / cash.** Columns: result, worst fall, days invested. If buy and hold wins, print it in the headline.

### Visual design

The original design looked like an exercise book. On 28 December the site switched to a dark theme. Buy and sell each have a distinct shape and label so colour alone never carries the meaning.

### The Lineup

The six curves share the same axes. Readers choose before the reveal. A fixed seed selects the simulated curves so the comparison can be reproduced.
