# Product, users and demo

Written 27 Dec 2026. Labels: **V** = I opened the source (some pages through a fetch tool that summarises them). **S** = secondary: a search excerpt, abstract or third-party page. **I** = my inference. Prices and ratings are as seen on 27 Dec 2026.

## 0. The answer in six lines

1. Best first user: **a teacher running a statistics, economics or personal-finance class**, then self-taught retail strategy builders. Not small funds. (I)
2. The gap is not another strategy builder. Mainstream tools make it easy to build a backtest and hard to learn whether the result was luck. (I, from section 1)
3. Closest link to school: US Common Core asks students to use simulation to judge whether a result fits a chance model (HSS-IC.A.2, B.5). A placebo test is that lesson with market data.
4. Standout moment: **the Lineup**. Six result curves, one real, five placebo. The judge picks before the reveal.
5. Present it as a historical research tool: no current signal, no personal inputs, no broker connection.
6. Placebo testing is absent from the visible rivals, but it is **not new**. A NeurIPS 2026 paper, a student hackathon repo and a PyPI package do versions of it. Say "rare in this field", never "first".

---

## 1. Users, current tools, complaints, gap

### Tool facts

| Tool | Price seen | Complaints found | Source |
|---|---|---|---|
| TradingView | Free; Essential Rs 645, Plus Rs 2,095, Premium Rs 4,195, Ultimate Rs 17,333 a month, billed annually (V) | Billing and hard-to-reach support; about 1.5/5 on Trustpilot Canada (S). I found nothing solid on repainting. | [pricing](https://www.tradingview.com/pricing/), [reviews](https://ca.trustpilot.com/review/tradingview.com?page=8) |
| QuantConnect | Free; Researcher $74/mo; Team $168; Trading Firm $480; Institution $1,272 (V). A search excerpt of the same site showed Researcher at $84, so recheck. | 3.9/5 from 72 reviews. Complex API, thin documentation, hard for beginners (V) | [pricing](https://www.quantconnect.com/pricing.md), [reviews](https://ca.trustpilot.com/review/quantconnect.com?page=3) |
| Composer | Starter $0; Advanced $10/mo; Pro $32/mo billed yearly; Business $2,000/yr (V) | 2.6/5 from only 29 reviews. Withdrawals, slow support, surprise fees (V). I found no independent live-versus-backtest study. | [pricing](https://www.composer.trade/pricing), [reviews](https://www.trustpilot.com/review/composer.trade) |
| Streak (Zerodha) | Free to Zerodha users (S) | Users report profit in backtest and loss live (posts from 2019 and 2021). In Dec 2025 a user showed one signal at 9:20 in backtest, 9:23:41 in virtual and 9:25 live. Streak said small differences are expected. (V) | [free](https://zerodha.com/z-connect/streak/streak-is-now-available-for-all-zerodha-users-at-no-cost), [thread 1](https://tradingqna.com/t/did-anyone-actually-make-profits-while-using-streak/52933), [thread 2](https://tradingqna.com/t/streak-operates-on-different-clocks-it-needs-a-fix/189928) |
| Smallcase | Transaction and subscription fees that vary by basket (S) | High provider fees, providers leaving (S, one press article) | [fees](https://www.smallcase.com/learn/smallcase-fees-and-charges/), [The Ken](https://the-ken.com/story/smallcase-bet-on-diy-investors-then-diy-investors-moved-on?modal=login) |
| Portfolio Visualizer | Free (15 assets, limited history); Basic $30/mo; Pro $55/mo, billed annually (V) | No solid complaint thread found | [pricing](https://www.portfoliovisualizer.com/pricing) |
| Koyfin | Free; Plus $39/mo; Premium $79/mo; Advisor Core $209/mo; Advisor Pro $299/mo, billed annually (V) | Not researched further. It is data and charts, not decisions. | [pricing](https://www.koyfin.com/pricing/) |
| Danelfin | Third-party pages conflict: $17, $29, $79 a month (S) | 4.1/5 from 36 reviews. Losses after following scores, scores that jump within days, a surprise $708 charge that was refunded (V) | [reviews](https://de.trustpilot.com/review/danelfin.com), [prices](https://softwarefinder.com/artificial-intelligence/danelfin) |
| Simply Wall St | About $10.95 and $21.50 a month (S; official page showed no price) | Billing complaints; a reviewer warns against using its visual score as a buy signal (S) | [plans](https://simplywall.st/plans), [tool page](https://tradingtools-directory.pages.dev/tools/simply-wall-st/) |
| Investopedia simulator | Free, $100,000 virtual (S) | No reliable complaint evidence found | [roundup](https://boredom-at-work.com/best-paper-trading-apps/) |
| Stock Market Game | Free or low cost; $100,000 virtual; grades 4-12 and up; 700,000+ students a year by its own count (V) | Rewards short, concentrated bets (S); carries a political slant (V, abstract) | [site](https://www.stockmarketgame.org/), [Feuerstein 2019](https://digitalcommons.bucknell.edu/fac_journ/1640), [critique](https://www.advisorperspectives.com/articles/2018/06/25/the-real-losers-in-the-stock-market-game) |

### By user

| User | Need after the hackathon | Gap | Fit |
|---|---|---|---|
| Finance, economics or statistics teacher | A 40-minute lesson with a right answer, no accounts, no live money | Simulators rank by profit over a few weeks, so luck wins. None I saw grade reasoning. | **Best** |
| Student | See why one good result proves little | Same | **Best** |
| Retail strategy builder | "Is my backtest luck?" before spending money | Builders sell creation. Doubt is left to help pages. Composer itself [warns about over-tuning](https://www.composer.trade/learn/avoid-overfitting) (S). | Good |
| Adviser | A record of why a model said what it said | Client suitability, custody and compliance are missing here | Weak now |
| Broker | A safety screen before a customer deploys an algo | Long sales cycle and registration duties | Possible later |
| Small fund | Portfolio research on many assets | A five-factor, one-product tool is too small. They have code already. | Poor |

### Evidence that the problem is real

- 888 Quantopian strategies: backtest Sharpe said almost nothing about later results (R² below 0.025). More backtesting went with a bigger gap. (V, abstract) [Wiecki et al.](https://quantopian-archive.netlify.app/forum/threads/q-paper-all-that-glitters-is-not-gold-comparing-backtest-and-out-of-sample-performance-on-a-large-cohort-of-trading-algorithms)
- SEBI: 93% of over 1 crore individual F&O traders lost money in FY22-FY24, about Rs 1.8 lakh crore in total. About 91% lost in FY25. (S) [FY22-24](https://taxguru.in/sebi/sebi-study-shows-93-percent-individual-fo-traders-incur-losses.html), [FY25](https://moneylife.in/article/91-percentage-of-retail-traders-lost-money-in-derivatives-losses-in-fo-surged-41-percentage-to-rs105-lakh-crore-in-fy25-sebi-study/77613.html)
- SEBI's 2025 survey: 36% of investors have moderate or high market knowledge. (S) [Moneylife](https://moneylife.in/article/just-1-in-10-indian-households-invests-in-stocks-finfluencers-driving-retail-trends-sebi-survey/78471.html)

**Against the idea:** complaints cluster on billing, support and withdrawals, not on "nobody told me it was luck". Demand for doubt is weak, and people pay for hope. That is one more reason to start with teachers, who are paid to teach doubt. (I)

---

## 2. What a K-12 education AI company could do with it

### Requirements

| Place | Finding | Label |
|---|---|---|
| US | 39 states require a personal-finance course to graduate, up 4 since 2024. 22 require economics, down 4. | V [CEE 2026](https://www.councilforeconed.org/wp-content/uploads/2026-Survey-of-the-States-printable.pdf) |
| US, stricter count | 30 states require a standalone course. Some are still rolling out. Quote both numbers and say why they differ. | V [NGPF](https://www.ngpf.org/blog/advocacy/how-many-states-require-students-to-take-a-personal-finance-course-for-high-school-graduation/) |
| US finance standards | Grade 12 covers comparing performance with a benchmark such as the S&P 500 (12-13) and automated trading platforms (12-10). Grade 8 covers diversification (8-5). | V [2021 National Standards](https://www.councilforeconed.org/wp-content/uploads/2021/10/2021-National-Standards-for-Personal-Financial-Education.pdf) |
| US maths standards | HSS-IC.A.2: decide whether a model fits results, for example by simulation. HSS-IC.B.5: use simulation to judge whether a difference is significant. B.6: evaluate reports based on data. | V [Common Core](https://learning.ccsso.org/wp-content/uploads/2022/11/ADA-Compliant-Math-Standards.pdf) |
| India | New NCERT Class 9 Social Science book has "Managing Your Personal Finances", covering shares, mutual funds, and risk against return. A chapter in a book does not mean every school teaches it. | V [Outlook Money](https://www.outlookmoney.com/personal-finance/childrens-day-2026-how-ncert-is-bringing-financial-literacy-into-classrooms); caveat S [Policy Edge](https://www.policyedge.in/p/inquiry-insights-ncert-class-9-financial-literacy-from-school-reach-to-learning-outcomes) |
| El Salvador | From 2026 the bachillerato adds "Finanzas y Economía" (second year, includes bitcoin and blockchain) and a computing course with AI and data analysis. The ministry programme file did not open, so I could not check its units. | V press [elsalvador.com](https://www.elsalvador.com/noticias/nacional/inteligencia-artificial-bachillerato-escuelas/1259508/2026/) |
| El Salvador, competition | xAI plans Grok tutoring in 5,000+ public schools over two years. A new entrant faces a national incumbent. | S [xAI](https://x.ai/news/el-salvador-partnership) |
| Elsewhere | PISA 2022: 20 systems tested; about one in five students lacks basic financial literacy. The OECD advises making it compulsory. | S [OECD](https://www.oecd.org/education/pisa-2022-results-volume-iv_5a849c2a-en) |

I found no public link between Dumroo and El Salvador or India. Public descriptions, mostly company-written, say it helps teachers build lessons and see student understanding. (S) [startup-seeker](https://startup-seeker.com/company/dumroo~ai)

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

## 3. How a firm would adopt it

### Integration surface (I)

- **In:** a daily price file, a frozen config file, a cost table.
- **Out:** one JSON decision record per day, a metrics file, a static HTML replay.
- **Calls:** `decide(date, config)` and `replay(date)`. The same inputs give the same output.
- **Not included:** broker connection, client data, order routing.

**Decision record:** run id, code commit, config hash, data hash, data cut-off, five raw factor values, five votes, weights, score, thresholds, risk checks passed or failed, final action, size, stop, one-sentence reason, nearest flip, override (who, when, why), previous record's hash. A hash chain shows that a record was altered. It does not prove the first record was true.

What reviewers look for:
- FINRA's 2026 report suggests storing prompt and output logs, recording model versions, tracking agent actions and deciding where a human sits in the loop. (V) [FINRA](https://www.finra.org/rules-guidance/guidance/reports/2026-finra-annual-regulatory-oversight-report/gen-ai)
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

## 4. Winning trading and quant projects, 2023-2026

**I found no published judge comments criticising specific trading entries.** What follows comes from criteria and what placed.

| Event | Result | Lesson | Label |
|---|---|---|---|
| Alpaca AI Trading Agents, Aug-Sep 2026 | Criteria: P&L, technology, originality, presentation. Required a one-page write-up on logic and **risk gates**. | Risk gates were a required exhibit | V [recap](https://lablab.build/ai-hackathons/alpaca-ai-trading-agents-hackathon) |
| Same, 1st: Autobelay | Model researches and proposes defined-risk options trades | Narrow job for the AI | S search summary |
| Same, 2nd: Should-AI Buy? | Council with an opposing "Red Team", fixed risk gates, visible 8-stage decision path, dense terminal look. README gives **no returns**. | Challenge and explanation placed without a performance claim | V [repo](https://github.com/nabielnovelkhubran/Should-AI-Buy) |
| Same, 3rd: Killswitch Capital | AI proposes, fifteen fixed gates decide | Same pattern | S |
| Same, finalist: Deflow | Twelve fixed "breakers"; every fill **and refusal** is hash-chained | Log the trades you did not take | V [winners page](https://lablab.build/apps/recent-winners) |
| Gator Quant Hacks, systematic track winner: Reading the fine print | Reported that a +104% run came from a label/backtest mismatch, and treated Sharpe above 3 as a bug report | Telling the story of a caught error can win | S [Devpost](https://devpost.com/software/reading-the-fine-print) (page blocked) |
| QuantConnect league, Q1 2025: UC San Diego | Won as the most profitable of 30 teams | Pure-return contests differ from this brief | V [UCSD](https://cse.ucsd.edu/about/news/student-quant-club-wins-quantconnects-open-source-trading-competition) |
| NYU Stern x Quantit, autumn 2026 (no prize stated) | Audit agent: delay test, break-even cost, count of tries, random portfolios, verdict FUND/PILOT/PASS | Closest rival idea. Its own score falls just under its bar after counting 31 tries, and it says so. | V [repo](https://github.com/MaverickFuu/quant-backtest-agent) |

**Shared traits (I, small sample):** the AI never has the final word; rules are visible; one memorable device; limits stated; a path from input to refusal shown in seconds.

**Warning:** a repo named `Fiendglerejuvenate/lhuegv` copies the second-place project and adds an odd external link. Do not clone it.

**Prior art on placebos:**
- [NeurIPS 2026, "Would Your LLM Trader Beat a Placebo?"](https://neurips.cc/virtual/2026/160286): keeps trigger, stop, timing and costs, moves only the cited level, and finds no usable effect. (V, abstract)
- [falsify-quant](https://pypi.org/project/falsify-quant/0.1.1/) on PyPI scores whether an edge is real. (S)
- [A developer's account](https://www.mql5.com/en/blogs/post/781288): shuffling buy/sell direction is useless for a buy-only system, because every fake equals the real one. The fix was to shift the entry day. (V) **This trap applies directly if the project is long-only.**

---

## 5. Explaining a trade to someone who knows no finance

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

### Good and poor examples (my judgement)

- **Good:** bus-arrival dot plots (chance as countable things); Loy's classroom lineups (test before theory); the NYU audit's plain verdict; Deflow's logged refusals.
- **Poor:** a single 1-10 score with no spread; gauges and speedometers; a return with no benchmark or worst fall beside it; dense dark terminals; green and red as the only signal.

### Honest benchmark strip

Always show four rows, same dates, same costs: **this system / buy and hold / same time in the market, no skill / cash.** Columns: result, worst fall, days invested. If buy and hold wins, print it in the headline.

### Visual direction: "The marked exercise book"

*Replaced on 28 December. The page now has a dark trading look: one font (IBM Plex Sans), green for buy and red for sell, each with its own shape and word. Two rules from below stay: magenta marks only what a person did, and one colour, now amber, marks only the reason.*

A sheet of squared school paper, not a trading desk. The machine shows its working. The human marks it.

- **Colour:** paper `#F6F9FC`, grid `#D3DEEB`, ink `#14213D`, for `#1F5FBF`, against `#B8460E`, no view `#5F6B7A`, human pen `#A3126B`, highlighter `#FFE45C` behind the reason only. Each text colour computes to at least 5:1 on the paper. Blue and orange replace green and red, and every vote also carries a word and a shape.
- **Type:** Schibsted Grotesk for headings; Atkinson Hyperlegible Next for text; Atkinson Hyperlegible Mono for numbers. Body 18 px. The decision sentence is the largest thing on the page.
- **Layout:** one column, about 720 px, with a ruled left margin. The margin holds date, data cut-off and record id. The body reads top to bottom: decision sentence, five bars, what would change it, risk check, what happened next (hidden until clicked).
- **Pen rule:** magenta appears only when a human overrides. Nothing else may use it.
- **Avoid:** candlesticks on the first screen, neon, glass cards, tickers, gauges.

**Sample decision sentence (illustrative):** "STAY OUT. Two factors say buy, two say sell, one has no view. We need three to agree."

### The standout moment: the Lineup

1. Six small curves, same axes, no labels. One is the real factor. Five are its placebos.
2. Prompt: "One of these used real information. Which?" The viewer must choose.
3. Reveal: the real curve inks in. The placebo cloud (N = 999) draws behind it, with one line: "Real beat 871 of 999 fakes" (illustrative).
4. The verdict is a word: **Better than luck / Can't tell / No better than luck.**

Rules that keep it honest:
- The five fakes come from a fixed seed, not hand-picked.
- One guess proves nothing: chance is 1 in 6. The verdict uses the 999, not the viewer.
- The fake keeps the factor's own pattern, trade count, costs and time in market. Only its timing moves.
- If the real curve is easy to spot because it looks different in kind, the placebo is badly matched. Fix it.
- Never build it from the locked final data before the final run.

---

## 6. Demo, questions, names

### Three-minute script

| Time | Screen | Say |
|---|---|---|
| 0:00-0:20 | Lineup, unlabelled | "One of these six used real information. The other five are fakes. Pick one." Pause. |
| 0:20-0:40 | Reveal and verdict | "Most trading demos never show you the fakes. This one does it for all five factors." |
| 0:40-1:20 | Replay one real day | Read the decision sentence. Five bars. "Here is what would have flipped it." |
| 1:20-1:40 | A STAY OUT day and a blocked trade | "Saying no is a decision, and it is logged." |
| 1:40-2:15 | Honest benchmark strip, final test | Result, worst fall, target hit or missed, buy and hold. Say the bad number first. |
| 2:15-2:35 | Factor table | "This factor failed its placebo. Here is what I did about it." |
| 2:35-2:50 | Override in magenta | "A person can overrule it. Both answers are kept." |
| 2:50-3:00 | Title and limits | "Swap the price file for a class experiment and the question is the same: lucky, or real?" |

Record the replay from fixed data. Keep a cut without the lineup pause in case the time limit is strict.

### Ten hardest questions

1. **Does it make money?** Give the locked-test figure, costs included, and buy and hold beside it. If it lost, say so first. "The brief asked for honest testing. That is what I can defend."
2. **Why not just buy an index fund?** "For most people, that is the better choice, and the benchmark strip shows it. This is for testing claims, not replacing the fund."
3. **Why these five factors?** One sentence of reason each, its source, and what result would have made you drop it. Then its placebo rank.
4. **How do I know you did not peek at the final data?** Show the commit that froze the config, the data hash and the single final run. Admit that a commit shows order, not intent.
5. **How many versions did you try?** Give the count from the run log. "More tries raise the odds of a lucky winner, so the count is in the report."
6. **Isn't a placebo test just a permutation test?** "Yes. The idea is old, and a 2026 NeurIPS paper applies it to trading. My part is making each fake match the factor's trade count and time in market, and showing it to someone who knows no statistics."
7. **A factor failed. Why keep it?** Either it was removed before the final test, or it is labelled as failed. "Can't tell" with few trades is not the same as "no effect".
8. **AI wrote this. What do you understand?** Offer the live change: alter the vote threshold, rerun, predict the direction first.
9. **What breaks in real trading?** Fills, gaps through the stop, changed costs, stale data, a changed market. Name what the backtest assumes for each.
10. **What has this to do with K-12?** "Three parts carry over: show the evidence, say 'not enough evidence', and let the teacher overrule. The trading part does not. I have not tested it with students."

### Ten names

I ran quick web searches, several names to a query. I did **not** check trademarks, domains or app stores. "None seen" means only that.

| # | Name | Meaning | Clash |
|---|---|---|---|
| 1 | **Show Your Work** | What every maths teacher says | None seen in trading; it is a known book title |
| 2 | **Lineup** | The standout moment | None seen; common word |
| 3 | **Decoy** | Real among fakes | None seen; may sound tricky |
| 4 | **Proofbook** | Exercise book of evidence | None seen |
| 5 | **Plumbline** | Checks that something is true | None seen |
| 6 | **Worked Example** | Classroom phrase | None seen |
| 7 | **Ruled Out** | What survives testing; ruled paper | None seen |
| 8 | **Five Witnesses** | Five factors giving evidence | Not searched |
| 9 | **Reckoner** | Old word for a calculator | None seen |
| 10 | **Tellback** | Explain it back to me | None seen |

**Pick: Show Your Work.** It says what the product does and speaks to a K-12 company.

*Renamed TradeMaster on 28 December 2026.*
Rejected: Quorum (a TradingView script and a swing-trade agent use it), Verity (research platform), Candor (finance firms), Null (crypto protocol), FairTest (from memory, a US testing-reform group).

---

## BUILD THIS (ranked)

Hours are rough guesses for one person with coding agents. Items 1-6 total about 8 hours. Items 7-9 are extra.

1. **Decision record** (1 h). One JSON line per day with the fields in section 3, including STAY OUT and blocked trades.
   Rule: `S = Σ w_i·v_i`, `v_i ∈ {-1,0,+1}`; BUY if `S ≥ T`, SELL if `S ≤ -T`, else STAY OUT; risk checks can only reduce or block.
   Test: rebuild 50 random days from the record alone; actions must match exactly.
   Judge value: factors and code quality.
2. **Matched placebo per factor** (2 h). Shift the factor's signal in time by a random offset (circular shift), keep everything else, N = 999. `p = (1 + count(placebo ≥ real)) / (N + 1)`.
   Test: a pure-noise factor should score p < 0.05 in about 5% of repeats; a planted factor that knows tomorrow must score near the minimum; check trade count and time in market stay close to real.
   Judge value: shows whether each factor helped, which the brief demands. With five factors, report all five and correct for five looks (Holm).
3. **The Lineup** (1.5 h). Six panels, forced guess, reveal, three-word verdict.
   Test: fixed seed gives the same panels; the real position is uniform across seeds; the page never leaks the answer in its labels.
   Judge value: the memorable 40 seconds.
4. **One-day replay page** (2 h). Decision sentence, five plain bars, risk check, hidden outcome.
   Test: no value on the page is dated after the decision's cut-off until the outcome is opened.
   Judge value: demo and explanation.
5. **Honest benchmark strip** (0.5 h). System, buy and hold, same exposure without skill, cash.
   Test: identical dates and cost rules; strip numbers equal the report file.
6. **Nearest flip** (1 h). Smallest set of votes that changes the action, plus the raw distance for one factor.
   Test: feed the changed inputs back to the engine; the action must flip, and no smaller set may flip it.
7. **Override in the log** (0.5 h). Keeps machine action, human action and reason. Never alters backtest results.
   Test: metrics are identical with and without overrides.
8. **Twenty-dot outcome plot** (0.5 h). Past trades with the same vote pattern, with the true count. Under 20 cases, print "too few to say".
9. **One-page class activity** (0.5 h). The Lineup as a lesson, mapped to HSS-IC.A.2 and HSS-IC.B.5. Marked "not tested with students".

## DO NOT BUILD

- A dark terminal, candlestick front page, tickers or gauges.
- A waterfall or force plot. Plain bars did as well.
- Any "today's signal", alerts, broker link or order button.
- A chatbot that explains trades. A template sentence from the record cannot invent a reason.
- Points, streaks, confetti or a profit leaderboard.
- Risk-profile questions or personal suggestions.
- Accounts, logins, teacher dashboards or a class roster.
- A buy/sell shuffle as the placebo if the system is long-only.
- Claims of "first", "proven", "compliant" or "improves learning".
- A second market or product.

## What I could not find

- Judge feedback on specific trading entries.
- An independent study of Composer or Streak live results against backtests.
- Any study of explanation charts for lay people on trading decisions.
- Danelfin's official prices, and the unit list of El Salvador's finance course.
- A court case settling the US publisher exclusion for signal software.
