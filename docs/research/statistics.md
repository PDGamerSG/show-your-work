# Statistical referee notes for a five-factor daily backtest

27 December 2026 · Research only · One product, one market, one prespecified direction for each test.

**INFERENCE — verdict.** Freeze the complete trading policy. Test its daily net return over cash once. Estimate five paired removal effects, use Holm on those five and present shifts as a separate timing diagnostic. Explain how a useless vote can still improve profit. Use all 32 configurations for allocation only. Choosing the winner from that table turns the holdout into development data. [Protocol, categories 1–7][ahm] · [Holm §2][holm] · [Attribution §§4–5][shap]

**Reading key.** VERIFIED means a source was opened and its indicated passage inspected, or the stated calculation ran locally. It does not mean an empirical paper was independently replicated. SECONDARY means only an abstract, snippet or indirect account was available. INFERENCE covers recommendations, calculations from assumptions, trade-offs and hours. For the method register, published methods and study findings carry VERIFIED unless marked differently. Every recommendation and application to the proposed system carries INFERENCE. The evidence screen is bounded. Search terms, locations and access failures are in the accompanying search log.

## 1 · What counts as evidence

**INFERENCE.** Let F denote all five factors. Use an aligned calendar of T sessions, including flat days. Use A sessions per year, here A = 252 as an assumption. For every subset S of the five factors, compute daily return $r_t(S)$ on prior equity, after all fills, costs, financing and cash accrual. Use $x_t(S)=r_t(S)-r_t(\text{cash})$. Give the assumed cash series and its source, even if the assumption is zero. Never pay the cash rate twice. Define $v(S)=A\bar x(S)$, an annual arithmetic rate in decimals. Multiply by 100 for percentage points. Report compound growth separately. Hold the risk rules, instrument, clock and costs constant. [Lo, eqs. 17–20][lo] · [Attribution §§1,4][shap]

| Claim | Fixed comparison | What could falsify it |
|---|---|---|
| INFERENCE · Whole system has positive expected net excess return | $\mu=E[x_t(F)]>0$ versus cash. Compare to an implementable passive benchmark descriptively as well. | A noisy positive result is inconclusive. A negative historical result fails the economic goal on this path. |
| INFERENCE · Factor j improves this particular policy | $\mu_j=E[d_{tj}]>0$, $d_{tj}=x_t(F)-x_t(F\setminus\{j\})$. Use all five paired columns. | Net lift is zero or negative, its uncertainty spans economically material losses, or it is driven by one burst of trades. |
| INFERENCE · Its timing matters | Replace its decision-time signal with prespecified counterfactual sequences and rerun. | Lots of equally persistent fakes beat it or its apparent advantage vanishes at comparable exposure. |
| INFERENCE · It adds information conditional on the others | Would require a credible joint null or conditional generator. | A duplicated signal can pass an unconditional timing test. No claim of independent information from this study. [Conditional randomization, supplement F][crt] |

**INFERENCE.** If the system claim and five removal claims must together have one 5% family-wise guarantee, first test the system at 5%. Only if it passes, open the family of five one-sided Holm tests at 5%. Otherwise still show the estimates and adjusted values as exploratory. If the system null is true any false claim requires passing it. If it is false, any false claim requires an error in Holm's family. This argument requires valid component tests. With a bootstrap it is approximate. Do not also promote a second family of placebo ranks into headline discoveries. [Holm §2][holm]

## 2 · Method register

Use $d_{tk}$ for benchmark loss minus candidate loss, or candidate net return minus benchmark net return. A positive value favors the candidate. Use $K$ actual competitors, $\bar d_k$ their means, $\hat\omega_k$ the estimated long-run standard deviation of $\sqrt T\bar d_k$, and $d^*$ one joint time resample of the entire matrix. Use the same dates for all columns in each draw. $\Phi$ denotes the standard normal CDF. INFERENCE applies to engineering choices below.

### Sampling uncertainty

**VERIFIED · [Lo (2002), The Statistics of Sharpe Ratios, eqs. 17–20][lo].** For daily excess returns let $s=\bar x/\hat\sigma$. Under independent Gaussian returns the asymptotic standard error of the daily Sharpe is $\sqrt{(1+s^2/2)/T}$. For stationary additive returns with autocorrelations $\rho_h$, the population aggregation is

$$SR_A=\frac{A\,SR_1}{\sqrt{A+2\sum_{h=1}^{A-1}(A-h)\rho_h}}.$$

This is time aggregation of sums. The independent scaling $\sqrt A s$ describes performance relative to dispersion. INFERENCE · Show the conventional annualized figure with its assumption. Avoid estimating 251 noisy lags as the main number on a short sample. A standard error for the mean is different from a standard error for a Sharpe ratio. Keep flat days and mark ratios undefined when the denominator is zero. [Ledoit & Wolf, §3][boot]

**VERIFIED · [Newey and West, eq. 5][nw].** For a mean, $\hat\gamma_h=T^{-1}\sum_{t=h+1}^T(d_t-\bar d)(d_{t-h}-\bar d)$ and $\hat\omega^2=\hat\gamma_0+2\sum_{h=1}^L(1-h/(L+1))\hat\gamma_h$. Use $z=\sqrt T\bar d/\hat\omega$ asymptotically, with finite moments, weak dependence and suitable bandwidth. INFERENCE · Optional check for the mean only. Freeze the lag choice. A persistent change of regime can invalidate the approximation.

**VERIFIED · [Politis and Romano (1994), The Stationary Bootstrap, §2 and Theorems 1–2][sb].** Draw one row uniformly. For each next row restart at a fresh uniform index with probability $1/L$, otherwise advance one modulo T. Equivalently concatenate blocks of independent geometric lengths with mean L, truncate at T, then recompute the statistic. Validity requires stationary, sufficiently weakly dependent data and moment conditions, with block length growing slowly relative to T in asymptotic theory. INFERENCE · Use this on the joint realized daily return differences for the main estimate. This conditions on the frozen policy. It does not refit a search or simulate a fresh chronological margin account. Small L can miss persistence. Large L gives few effective blocks. A permanent shutdown or rare single burst can make uncertainty estimates unconvincing.

**VERIFIED · [Ledoit and Wolf (2008), §§3.2–3.3][boot].** To compare Sharpe ratios use $\Delta=s_1-s_2$, resample aligned pairs in fixed circular blocks, recompute $\Delta^*$ and its time-series standard error. With $q$ the $1-\alpha$ quantile of $|\Delta^*-\Delta|/SE^*$, form $\Delta\pm q\,SE$. The paper specifies the block-based standard errors and calibration. The statistic needs finite moments, nondegenerate volatilities and defensible dependence modeling. INFERENCE · Report Sharpe descriptively. A valid test of a paired mean is easier to defend than a ratio of two noisy estimates.

### Selecting a strategy

**VERIFIED · [Bailey and López de Prado (2014), The Deflated Sharpe Ratio, eqs. 1–2][dsr].** The probabilistic Sharpe ratio at daily benchmark $b$ is

$$PSR(b)=\Phi\left(\frac{(s-b)\sqrt{T-1}}{\sqrt{1-g_3s+(g_4-1)s^2/4}}\right).$$

Here $g_3$ is return skewness and $g_4$ raw kurtosis (Gaussian 3). For $N>1$ effectively independent trials with approximately normal null Sharpe estimates centered on zero, sample dispersion $\sigma_s$ across trial Sharpes in the same daily units, and Euler's constant $\gamma$, use

$$b_N=\sigma_s[(1-\gamma)\Phi^{-1}(1-1/N)+\gamma\Phi^{-1}(1-1/(eN))],\quad DSR=PSR(b_N).$$

INFERENCE · This asks whether the selected winner clears an approximate expected lucky maximum. It is neither a posterior probability of skill nor an exact family-wise test. For one prespecified strategy use a fixed benchmark, e.g. 0, without this maximum approximation. Avoid DSR for an incomplete search log, an uncertain effective N, unstable higher moments or serially dependent observations. Five features do not imply five independent strategies. The 32 attribution runs do not automatically count as 32 searches either. They become selection opportunities if used to change the winner.

**VERIFIED · [Bailey, Borwein, López de Prado and Zhu, The Probability of Backtest Overfitting, §§2–3, 2015 revision][pbo].** CSCV takes a $T\times K$ matrix of aligned returns from alternative strategies observed through time. Partition rows into an even number S of equal contiguous blocks. For every one of $\binom{S}{S/2}$ training halves, select the best in-sample rule under a fixed score. On the complement, rank that same rule from 1 worst to K best. Record $\omega=r/(K+1)$ and $\lambda=\log(\omega/(1-\omega))$. Estimate PBO by the share $\lambda\le0$, counting the median as failure under this convention. INFERENCE · Freeze ties, use midranks out of sample, and report exact median ties separately. Large values suggest unstable ranking in this candidate set. A low value can coexist with losses, leakage or weak rivals. Ten blocks would give 252 overlapping splits, not 252 independent histories. Use only as a development diagnostic if there was a material competition among strategies. No meaningful one-column PBO.

**VERIFIED · [White (2000), A Reality Check for Data Snooping, §§2–3][white].** Test $H_0:\max_k E d_k\le0$. Take $V=\max_k\sqrt T\bar d_k$ and compare to $V^*=\max_k\sqrt T(\bar d_k^*-\bar d_k)$ over joint stationary resamples. Reject on a sufficiently large upper tail statistic. Centering all at zero gives a least-favorable null. This needs a complete comparable family, consistent joint bootstrap and stable short-memory differentials. INFERENCE · Irrelevant volatile alternatives can make it conservative. A rejection does not identify the successful factor. Skip for one frozen policy.

**VERIFIED · [Hansen (2005), A Test for Superior Predictive Ability, §§2–3][spa3].** Same global null. Form $z_k=\sqrt T\bar d_k/\hat\omega_k$, $V=\max(0,\max_k z_k)$ and $\hat\mu_k^c=\bar d_k\mathbf1[z_k\le-\sqrt{2\log\log T}]$. In each joint bootstrap take $V^*=\max(0,\max_k\sqrt T(\bar d_k^*-\bar d_k+\hat\mu_k^c)/\hat\omega_k)$. Use the upper tail. The consistent version keeps obviously poor rules below zero, reducing their influence. Needs positive consistent long-run variance estimates and weak dependence. INFERENCE · Tiny variances, omitted trials, and tuning after testing break the argument. Use instead of White only for a real benchmark contest. It does not allocate factor credit.

**VERIFIED · [Romano and Wolf (2005), Algorithms 3.1–3.2 and 4.1–4.2][rw].** To identify individual winners while controlling the chance of any false rejection, order observed one-sided t statistics descending. For each remaining set R compare to the $1-\alpha$ quantile of $\max_{j\in R}(\bar d^*_j-\bar d_j)/SE^*_j$ using the same joint resamples and new standard errors. Reject every exceedance, remove them and continue until none pass. Requires consistent joint approximation and valid studentization. INFERENCE · This uses correlation and can improve power over simpler bounds. Five tests do not justify the extra calibration burden here. Independent randomizations per column cannot stand in for a joint bootstrap.

**VERIFIED · [Holm (1979), §2][holm] and [Harvey, Liu and Zhu (2016), §3.4][hlz].** For ordered p-values $p_{(1)}\le\cdots\le p_{(m)}$, return $\tilde p_{(i)}=\min(1,\max_{j\le i}(m-j+1)p_{(j)})$ and restore original order. This controls family-wise error under arbitrary dependence **if the marginal p-values are valid**. For five tests, compare sequentially to 0.01, 0.0125, 0.01667, 0.025 and 0.05, stopping at the first failure. INFERENCE · Implement. Keep all five slots even if a factor never changes a decision. Give it p = 1 for the family and show “no comparison” in the table. Holm does not cure a bad null.


### Factor discovery and replication

**VERIFIED · [Harvey, Liu and Zhu, … and the Cross-Section of Expected Returns, §§3–4][hlz].** Their historical exercise collects 316 factors, converts reported t-statistics into p-values, applies family-wise or false-discovery adjustments and translates cutoffs back to t units. Bonferroni gives $\alpha/m$, Holm is above, and Benjamini–Yekutieli uses the largest i with $p_{(i)}\le i\alpha/[m\sum_{k=1}^m1/k]$ and rejects through i. For a two-sided normal approximation the corresponding absolute threshold is $\Phi^{-1}(1-p_{\mathrm{cut}}/2)$. Their hidden-test and dependence assumptions matter to the advertised hurdle above 3. INFERENCE · A literature-wide factor search differs from five prospectively specified policy contrasts. Do not borrow a universal hurdle or equate false-discovery rate, an expected proportion, with the chance of any false discovery.

**VERIFIED · [Harvey and Liu (2015), Backtesting, eqs. 1–5 and Exhibit 3][bt].** For a positive winner and independent Gaussian periods use $t=s\sqrt T$, $p=2[1-F_{t,T-1}(|t|)]$. Under independent all-null trials, $p_M=1-(1-p)^M$. For a known family use its adjusted p-values, for example Holm. Map back to the daily equivalent $s_h=F^{-1}_{t,T-1}(1-p_M/2)/\sqrt T$, annualize consistently and define haircut $1-s_h/|s|$ when nonzero. The authors also simulate missing trials using their model of published tests. INFERENCE · An equivalent significance measure is not a forecast of lower profit. Arbitrary trial counts, state dependence, and a blanket 50% haircut are poor choices. Skip the haircut.

**VERIFIED · [Harvey and Liu (2021), Lucky Factors, eqs. 5–10 and §3][lucky].** Their time-series panel version asks whether adding factor g improves cross-sectional pricing over baseline factors f. Regress $g_t=\delta_0+\delta'f_t+e_t$ and replace g by $g_t-\hat\delta_0$ to impose a sample null of no incremental intercept reduction. For test assets i let $a_i,a_i^+$ be base and augmented intercepts and $s_i$ the base intercept standard errors. One score is $\sum_i(|a_i^+|-|a_i|)/s_i$ divided by $\sum_i|a_i|/s_i$. More negative is better. Jointly resample dates of assets, baseline and all adjusted candidates, refit, and use the minimum score across candidates in each null draw for the best candidate's lower-tail comparison. Repeat for an expanded baseline as specified. INFERENCE · This requires multiple test assets, a defensible pricing model and valid resampling of dates. It is not a one-series trading test. Borrow the idea of removing only the incremental effect under the null. Subtracting the mean of a technical indicator does not accomplish that.

**VERIFIED · [McLean and Pontiff (2016), eq. 1 and Table II][mp].** Estimate monthly predictor portfolio returns $R_{it}=\alpha_i+\beta_1I_{\text{after sample, before publication}}+\beta_2I_{\text{after publication}}+e_{it}$ with predictor effects and errors allowing contemporaneous dependence. Their sample of 97 stock predictors showed average declines of 26% and 58% respectively from the in-sample mean. The first estimate is an upper bound in their interpretation of mining effects. INFERENCE · This is observational evidence, dependent on samples, regimes and publication dates. Show chronological decay, avoid scaling a new strategy by either number.

**VERIFIED counterevidence · [Jensen, Kelly and Pedersen, Is There a Replication Crisis in Finance?, Fig. 1 and pp. 3–6][jkp].** Their definition of replication, choice of which original claims count, factor construction and joint Bayesian modeling matter. Their global analysis across 93 countries reports 82.4% replication. INFERENCE · A directional result can replicate at a lower magnitude. Neither this paper nor McLean–Pontiff establishes the performance of one daily trading rule.

### Time order, purging and later evidence

**VERIFIED · [Arnott, Harvey and Markowitz (2019), A Backtesting Protocol in the Era of Machine Learning, categories 1–7][ahm].** The checklist spans motivation, multiplicity and methods, sample and data, validation, dynamics, complexity and research culture. The authors warn against modifying an unsuccessful rule using the same evaluation period and ignoring execution costs. INFERENCE · Use the entire checklist lightly. A process record is evidence of discipline, not a statistical correction.

**VERIFIED · [López de Prado (2018), Advances in Financial Machine Learning, §§7.4,12.4][book] and [skfolio source, _n_test_paths][skcode].** Purged cross-validation removes a training outcome $[a_i,b_i]$ if $\max(a_i,a_j)\le\min(b_i,b_j)$ for any test outcome j using closed intervals. Embargo removes later training observations immediately after each test block to a predetermined dependence horizon. Fit transforms inside each training split. In CPCV, partition into N chronological groups, hold out each k-group combination, purge and embargo, fit and predict. Each group has $\binom{N-1}{k-1}$ held-out predictions. Recombine into that many paths each covering all groups once, using $\binom Nk$ fits. INFERENCE · For N = 6, k = 2 there are 15 fits and 5 dependent paths. This is distinct from CSCV's ranking exercise. Future training folds are possible. For a fixed rules engine, use chronological development and one terminal test. For fitting, only train on labels resolved by the actual fit time. A purely backward-looking warm-up may use history before the boundary. Overlapping label information, centered transforms and global normalization are different issues.

**VERIFIED · [Paskaramoorthy, van Zyl and Gebbie, 2025 preprint][iid].** They analyze IID resampling versus chronological rolling mean-variance estimation, deriving autocovariance-related bias and examining it by simulation and empirical comparisons. Their measured bias can be small relative to sampling noise. INFERENCE · This does not license shuffling a persistent trading signal. The target estimator and dependence are different.

**VERIFIED · [Gençay, August 2026 preprint, §6.1 and Table 2][honest].** Their deliberately future-informed rule survived statistical checks and had reported DSR 1.00. INFERENCE · This is one constructed counterexample, sufficient to refute automatic leakage detection by high DSR. Enforce information timing in the engine.

**VERIFIED · [Santoni, Jouanne and Scullin, August 2026 preprint, §§6.6,7.2][minerva].** Across 352 enrolled strategies in a sealed equity evaluation, their composite diagnostic had Spearman correlation 0.013 with forward Sharpe, one-sided permutation p = 0.40. The authors discuss restricted performance variation and a later DSR benchmark change. INFERENCE · This is a vendor-authored experiment on a particular population. It motivates avoiding a combined robustness grade. It does not invalidate the constituent methods for their original purposes.

**SECONDARY · [Harvey, Sancetta and Zhao, 2026 NBER Working Paper 34898][nber].** The abstract advocates accounting for dependence, the null distribution and selection, with a proposed threshold of at least 3 for the factor literature. I could not inspect the complete working paper. I did not use its derivation.

## 3 · Power on a truly untouched period

**VERIFIED local simulation ·** power.py and power.csv, seed 20261227, one million draws per combination. For independent Gaussian daily net excess returns and true annual Sharpe S, $n=252Y$, draw $Z\sim N(0,1)$ and $U\sim\chi^2_{n-1}$ independently. Form $t=(Z+S\sqrt{Y})/\sqrt{U/(n-1)}$. This samples the sufficient statistics exactly. Count $t>t_{n-1,1-\alpha}$ or $|t|>t_{n-1,0.975}$ for two sides. I checked the simulation against [SciPy's noncentral t distribution][nct] and the [one-sample calculation][power]. Worst absolute error in the primary comparison was 0.117 percentage points or less. Monte Carlo standard error is at most 0.05 percentage points per cell. Reusing the same base draws across Sharpes within each horizon reduces simulation noise in comparisons.

| Annual Sharpe | 2 yr | 4 yr | 8 yr | 12 yr |
|---|---:|---:|---:|---:|
| 0 | 4.96 / 0.98 / 4.99 | 4.95 / 0.96 / 4.93 | 4.99 / 1.00 / 4.97 | 5.02 / 1.01 / 5.02 |
| 0.3 | 11.11 / 2.82 / 7.04 | 14.75 / 4.15 / 9.14 | 21.35 / 6.97 / 13.59 | 27.27 / 9.92 / 17.98 |
| 0.5 | 17.39 / 5.22 / 10.87 | 25.85 / 9.16 / 16.93 | 40.83 / 18.10 / 29.31 | 53.57 / 27.64 / 41.02 |
| 0.8 | 30.34 / 11.55 / 20.44 | 48.06 / 23.22 / 35.82 | 73.09 / 47.38 / 61.85 | 86.94 / 67.18 / 79.07 |

Each cell gives percentage rejected under 5% one-sided / 1% one-sided / 5% two-sided. The middle number is the single-test power at the first Holm threshold, not the exact power of the five-test procedure. Row zero measures false positives. Display rounding can differ by 0.01 point from binary floating point rounding.

**INFERENCE.** Approximate years for 80% power are $[(1.645+0.842)/S]^2$, around 24.7 for S = 0.5. The exact noncentral-t inversion for 2, 4, 8 and 12 years gives 80%-power Sharpe thresholds of 1.76, 1.24, 0.88 and 0.72 at 5% one-sided. Those are different from the observed Sharpe needed for a one-off rejection, respectively 1.17, 0.82, 0.58 and 0.47. For a factor contrast S refers to the mean divided by the standard deviation of the paired difference and annualized. It is not the difference between two Sharpes. Serial dependence, nonstationarity, costs, sparse outcomes and active search can change power in either direction. A holdout establishes realized results and exposes failures under its conditions. It cannot certify future profitability or worst possible loss. [Lo][lo] · [Protocol][ahm]

**VERIFIED local selection check ·** selection.py, 100,000 Gaussian null draws conditional on one fixed set of five persistent sign paths, known volatility, no costs. Each nonempty subset trades the sum of its signs divided by five. The exact conditional z-test rejected 4.948% for the fixed full policy and 32.887% for the best of 31 unadjusted z-scores. Bonferroni at 5%/31 gave 2.191%. INFERENCE · Those percentages depend on the candidate correlations. Never use them as universal rates. [White][white]


## 4 · A factor trial that can fail

**INFERENCE · primary effect.** Fix one scalar before opening the test. Use the arithmetic mean of full minus masked net daily returns, never win rate conditional on the changed trades. Use the same dates and initial balances with separate position, exposure, stop and drawdown state in each run. Set a directional input to neutral, let an inactive veto pass, make a disabled multiplier one, and fix hard safety rules throughout. Record which decisions actually changed. [Attribution][shap] · [Stationary bootstrap][sb]

**INFERENCE · Calculation in pseudocode.** The bootstrap p-value below is an approximation to a mean test under the least favorable zero mean. It is distinct from an exact permutation test. B = 9,999 and L = 10 are proposed engineering choices for a short-horizon daily rule. Before locking, adjust L for the holding horizon and dependence seen only in development. Also list sensitivities L/2 and 2L without selecting by results. For slow monthly signals use much longer blocks and disclose the low count of effectively separate episodes.

    X = factor outputs known by each decision time
    returns[mask] = replay(X, mask, frozen_rules) for each mask from 0 to 31
    D = columns(full - cash, full - returns[31 XOR (1 << j)] for j in 0..4)
    observed = column_means(D)
    for b in 1..9999:
        I[0] = uniform_integer(0, T - 1)
        for t in 1..T-1:
            if uniform_01() < 1/L: I[t] = uniform_integer(0, T - 1)
            else: I[t] = (I[t-1] + 1) mod T
        E[b] = column_means(D[I, :]) - observed
    p = (1 + column_counts(E >= observed)) / (B + 1)
    interval95 = [observed - quantile(E,.975), observed - quantile(E,.025)]
    display_effect_and_interval = 100 * A * (observed and interval95)
    for each invalid column: set p to 1 for correction and mark unavailable
    adjusted = holm(p[1..5])  # keep all five slots

**INFERENCE.** These are individual two-sided 95% basic bootstrap intervals. The threshold for a one-sided 5% raw p-value is different. They are not simultaneous 95% bands. If simultaneous coverage is needed, use 99% individual intervals for the five via a union bound. Show dates of the profit-driving trades. A long shutdown, abrupt cost-regime change, or a handful of unique positions can invalidate a stationarity-based approximation. Keep all observed outcomes and label inference unavailable if necessary. Do not resample the test signal independently of the other columns to compute these intervals. [Stationary bootstrap][sb] · [Holm][holm]

### Timing counterfactuals

**VERIFIED principle ·** A valid randomization test needs the joint null distribution to be invariant under the transformations, or a valid conditional sampling model. Preserving a histogram is insufficient. [Hemerik and Goeman, Theorems 1–2][perm] · [Candès et al., Supplement F][crt]

| Proposed fake (INFERENCE) | Keeps | Destroys or changes | What the comparison means |
|---|---|---|---|
| Shift one output series by every cyclic offset | Values, run lengths on a circle, cyclic autocovariance | Calendar, joint relation to other inputs, some boundary turnover and regime alignment | Diagnostic of phase. Exact under cyclic invariance relative to everything fixed. Ordinary stationarity alone does not guarantee wraparound symmetry. [Group tests][perm] |
| Stationary bootstrap one output independently | Local runs within geometric blocks, marginal distribution in expectation | Alignment, long memory and cross-factor dependence. Block joins add transitions. | Sensitivity to equally persistent-looking fakes. No generic exact p-value. Contrast with joint resampling of the realized differences for the mean. [Politis–Romano][sb] |
| Random signs per predeclared block of a directional residual | Absolute magnitudes, zeros, within-block relative signs | Direction, sign dependence across joins, sometimes cost and exposure | Requires joint symmetry under each allowed flip for a formal test. A single global inversion has two outcomes. Do not invert a volatility estimate or a nonnegative gate. [Group tests][perm] |
| Shuffle security labels within dates and matched groups | Date-wise distributions, market-wide conditions, sector buckets if matched | Asset identity and usually persistence if redrawn each day | Needs exchangeable assets. A fixed permutation over a block can retain more serial structure. One instrument has no such test. [Group tests][perm] |
| Conditional draw of the entire factor path given other inputs | Dependence with the others if the conditional law is right | Additional alignment with the target under the conditional null | A duplicate has no random residual. A fitted residual shift can be illustrative, but relying on an estimated joint time-series law is a strong assumption. The published algorithm uses independent rows. [Conditional randomization][crt] |

**INFERENCE · implementation.** Construct the real, causally available factor series first. Shift its finalized output, never the price or the risk controls. For a sparse release factor keep eligibility dates and stale-data rules intact, e.g. shift the sequence of release surprises by whole releases and recompute as-of values. Do not fabricate pre-release access. A transformation that no longer forms a valid group is diagnostic. Include a turnover and exposure comparison, the fraction of changed positions and the number of distinct shifted sequences. Do not filter the fake distribution after seeing profit. Never mix development with held-out dates. The counterfactual may intentionally use future values within this offline diagnostic. It must be isolated from all actual trading decisions. [Yuan–Shou][tts] · [Protocol][ahm]

    for j in 0..4:
        base = returns[31 XOR (1 << j)]
        real = mean(returns[31] - base)
        for k in 1..T-1:
            fake = replace_only(X, j, rotate(X[j], k))
            Dfake[k] = mean(replay(fake, 31, frozen_rules) - base)
        tail[j] = (1 + count(Dfake >= real)) / T
        show real, quantiles(Dfake,[.05,.5,.95]), tail[j], turnover, exposure
    only_if_all_five_nulls_justified: report holm(tail) as timing tests

**VERIFIED method ·** Full enumeration includes the unaltered sequence once. For B random transformations drawn independently and uniformly from the group, count $p=(1+\#\{T_b\ge T_0\})/(B+1)$ with the observation included once in addition. Use ties against yourself. [Hemerik and Goeman §§2–3][perm] INFERENCE · Prefer all T−1 nonzero rotations for a short holdout. Otherwise use 1,999 or 9,999 random draws for a sufficiently large transformation space. At p = 0.01 and 9,999 independent simulated draws, the Monte Carlo standard error is approximately 0.001. Redrawing from a tiny orbit creates no extra time information. Excluding near shifts after inspection breaks the stated test.

**VERIFIED alternative · [Harris][shift], [Yuan and Shou (2024), eq. 3][tts].** For a strictly stationary shifted series independent of the entire fixed comparison process, prespecify radius r, keep the middle T−2r fixed dates and slide a window of the factor over offsets −r through r. Recompute the same statistic on the same center for every offset, starting flat each time. Let C count scores at least the aligned value including zero. The conservative bound is $\min(1,C/(r+1))$, **not** $C/(2r+1)$. With r = 199, 399 windows use 610 of 1,008 dates each, minimum bound 0.005. INFERENCE · This is an unconditional independence test. Price-derived signals and other price-derived inputs rarely justify that null. Do not promote it as a conditional test or pick r to improve the result.

### Simulation checks

**VERIFIED local ·** placebo.cpp and placebo.csv. Every cell is a rejection percentage across 3,000 paths per scenario. Random seed 20261228, 1,008 sessions, five independent symmetric sign chains, sign switch probability 0.10. Independently rotate each chain by a uniform starting phase to deliberately satisfy the cyclic null. The position is +1 for a vote sum at least 3, −1 for a sum at most −3, otherwise 0. Begin and end flat, charge 0.0001 per absolute unit traded including both legs of a reversal. The held votes precede $y_t=.01[\epsilon_t+(S/\sqrt{252})X_{1t}]$, with independent standard Gaussian noise. All-noise uses S = 0. The planted scenario uses S = 0.8 for **direct unit exposure to F1 before costs**, not for the threshold portfolio. The third scenario copies F1 into F2. The source tests every cyclic shift, the r = 199 conservative shift, and B = 1,999 joint stationary resamples with L = 10. An internal assertion checks the constant baseline subtraction against a separate calculation of per-day differences.

| Procedure, one-sided 5% | Null F1 raw | Any of five false, raw | Any of five false after Holm | Planted F1 raw power | Planted F1 Holm power | Exact clone, F1 Holm rejection |
|---|---:|---:|---:|---:|---:|---:|
| All cyclic shifts | 4.93% | 17.17% | 4.23% | 29.93% | 10.73% | 9.33% |
| Truncated shifts | 2.60% | 10.47% | 2.30% | 14.13% | 3.33% | 3.03% |
| Paired mean bootstrap | 4.87% | 12.17% | 2.30% | 17.93% | 6.23% | 7.47% |

**INFERENCE.** The paired null includes actual differences in cost and is not exactly on the zero-mean boundary. The truncated test discards dates. These tests target different hypotheses, so the table cannot rank them on power alone. F1 rejection when F2 copies it is not evidence of unique information. In the costed experiment noise signals can change threshold behavior and hence can have genuine economic effects. The columns counting the remaining noise inputs in the mixed scenarios must not be read as false-positive rates for the mean null. At 5% the approximate 95% Monte Carlo margin is 0.78 percentage points for 3,000 independent paths, at 30% about 1.64 points. Synthetic checks verify behavior in this laboratory only.

**VERIFIED local stress ·** stress.cpp and stress.csv. Test $\sum_t X_tY_t$ for two independent sign processes, no costs, 3,000 paths of 1,008 observations per case, all rotations or 999 random fakes. X flips with probability 0.1. Y flips with probability 0.5 or 0.1. The random phases are deliberate. At nominal 5% one-sided, the false-positive rates were as follows.

| Independent series | Circular | Shuffle days | Daily flips | 20-day flips | Geometric blocks, mean 20 |
|---|---:|---:|---:|---:|---:|
| Persistent X, IID Y | 4.53% | 4.57% | 4.67% | 4.23% | 4.87% |
| Both persistent | 4.93% | 21.77% | 22.10% | 6.27% | 6.27% |

**INFERENCE.** The second row is an adversarial example, not a fitted model of market returns. Even using blocks did not guarantee nominal size here. The exact circular null was engineered. [Group tests][perm] · [Time shifts][tts]

## 5 · Who gets credit

**VERIFIED method · [Moehle, Boyd and Ang, §§4.5–5.1][shap].** Use the value function above, run all bit masks 0–31, and keep each complete ledger. The empty model is the no-signal policy with unchanged hard protections. Give the baseline its own value. For j and any declared core C excluding j,

- Removal $v(F)-v(F\setminus\{j\})$ asks what would have changed in the full policy if the factor had been absent.
- Addition $v(C\cup\{j\})-v(C)$ asks whether it improved a specific simpler policy. $C=\varnothing$ gives standalone contribution.
- $\phi_j=\sum_{S\subseteq F\setminus\{j\}} [v(S\cup\{j\})-v(S)]/[5\binom4{|S|}]$ averages insertion across all 120 orders. The sum is $v(F)-v(\varnothing)$. The weights per subset at sizes 0–4 are 1/5, 1/20, 1/30, 1/20, 1/5. An unweighted average of 16 subsets is different.

**INFERENCE.** No refitting, reweighting, threshold adjustment, changed risk budget or changed dates for a frozen-rule ablation. If the rule needs three votes, singletons cannot trade. Mark that as a structural zero, and optionally show a prespecified feasible baseline such as the average marginal effect over all two-vote cores excluding j. If refitting is part of the intended production procedure, refit every variant using the identical past-only training schedule as a separate estimand. Examine development correlations, agreement on active dates, overlap, turnover and joint removals of close substitutes. In a binary game where either of two copies earns one unit, both removal effects are zero but Shapley gives each half. When both are necessary, both removal effects equal one and Shapley still gives half. These are allocations of the frozen policy's outcome. Causal or informational uniqueness needs more assumptions. [Conditional randomization][crt]

**INFERENCE · Quick implementation check.** For each stored subset of a common size, the removal and addition effects should be computed from exactly the same ledger as the corresponding Shapley term. Compare the following implementation against the 120 explicit orders. [Attribution][shap]

    v[m] = 252 * mean(returns[m] - cash) for m in 0..31
    for j in 0..4:
        bit = 1 << j
        removal[j] = v[31] - v[31 XOR bit]
        alone[j] = v[bit] - v[0]
        phi[j] = 0
        for m in 0..31 where (m AND bit) == 0:
            phi[j] += (v[m OR bit] - v[m]) / (5 * choose(4, popcount(m)))
    assert approx_equal(sum(phi), v[31] - v[0])

**VERIFIED local ·** attribution.py averages over the sign states and transition probabilities of the planted laboratory above. Annual arithmetic net lift of the complete policy over cash is 2.6505 percentage points in expectation. The real factor has removal lift 2.8683 and Shapley credit 1.4826. Each independent noise vote has positive removal lift 1.2808 and Shapley credit 0.2920. Each singleton is inactive. Removing a noise vote reduces exposure to the real signal under the fixed threshold. A random vote can thus improve a badly calibrated rule. All 32 subset results matched explicit enumeration of 120 orders within $10^{-10}$. Additive, duplicate, dummy and interaction-only tests passed. These are constructed expectations.

| Simulated vote | Standalone | Full minus removed | Shapley allocation |
|---|---:|---:|---:|
| Predictive F1 | 0.0000 | 2.8683 | 1.4826 |
| Each of four independent noise votes | 0.0000 | 1.2808 | 0.2920 |
| Sum over all five, before rounding | 0.0000 | 7.9915 | 2.6505 |

INFERENCE · The Shapley total reconciles to the full expected gain. Removal answers five different questions and counts overlapping contributions repeatedly. In this toy the engine with only F1–F4 needs unanimity to trade. The five-vote version needs four votes in agreement. The extra opportunities explain why even noise has value under this fixed threshold. [Attribution][shap]


## 6 · A verifiable lock

**INFERENCE design, based on [the protocol][ahm], [Git tags][git], [Git ancestry][ancestry], [GitHub attestations][gh] and [RFC 3161 §1][rfc].** No remote action or registration was performed.

1. Pick exact calendar boundaries before reviewing test outcomes. An example for ten complete years is six for development and four for final evaluation, for twenty years twelve and eight. Choose on history length and required warm-up alone. Select the latest complete dates as of the frozen cutoff. If any proposed test dates were used in design, disclose that and reserve genuinely untouched dates if available.
2. A deterministic split process writes a development snapshot and a separate final snapshot. Pin provider, exact symbol/contract, calendar, time zone, release and revision rules, price adjustments, missing-data conventions, raw byte hashes and canonical row hashes. Give development code only the development file. A separate loader may mechanically seal the test before inspection. Never fit a scaler or choose dates with its values. If redistributing the data is prohibited, give acquisition and verification steps and acknowledge that a revised source may prevent byte-identical replay.
3. Freeze one plain-text plan, the trial log including failures and prior exposure, feature formulas, actions and reasons, clock, warm-up, opening/closing conventions, position and stop logic, costs, assumptions about cash and benchmarks, profit target and loss limits, random seeds, software lock, report schema, masks, nulls, tails, thresholds and sensitivity runs. Include explicit rules for missing data, equal thresholds, no trades, bankruptcy and early risk halts. Commit the generator and tests as well as the plan. A manifest cannot include its own final commit ID. Reference that ID in a separate signed tag or subsequent run receipt.
4. Require a clean checkout. On a synthetic fixture, append or corrupt all future observations and assert earlier features, orders and fills stay unchanged. Test that a fill cannot occur before information is available. Compare hand-calculated reversal costs, final liquidation, gaps beyond stops and a risk shutdown. Reject a test-time code change or input hash mismatch. Record the frozen commit and optional signed tag. An independently verifiable pre-run timestamp or an existing hosted build attestation strengthens provenance if permitted.
5. Use a single deterministic run from the frozen revision to generate the declared holdout results, all masks, stress tests, timing diagnostics and one manifest with revision, input/output digests, configuration, versions, seed and invocation. Require results to be written to a new output area. Refuse an accidental repeated first run. Provide a separate replay operation for reviewers, explicitly labeled as replay. Separate variable wall-clock metadata from hashed deterministic results. If a substantive bug is discovered after viewing any output, retain the first report and mark revisions as post-test.
6. Stranger verification checks the signature against the expected key, ancestry, byte hashes, plan and runner at the frozen revision, and the absence of code changes between freeze and result. Regenerate on a clean checkout and compare canonical report and ledger digests. If numerical platforms differ, compare prespecified rounding and tolerances and show discrepancies. Example commands below are a proposed interface, not commands run here.

```sh
git verify-tag prereg-v1
git merge-base --is-ancestor prereg-v1 results-v1
git diff --exit-code prereg-v1 results-v1 -- src tests plan.yaml requirements.lock
git switch --detach prereg-v1
python -m audit replay --plan plan.yaml --out independent-replay
python -m audit compare --actual independent-replay --receipt receipt.json
```

**VERIFIED limitations.** [Git supports force replacement and backdating of tags][git]. [A signature verifies the tag object][verify]. [RFC 3161 supports proof a datum existed by a time][rfc]. [Build attestations link an artifact to its build and revision][gh]. INFERENCE · None demonstrates absence of a private preliminary run, a discarded branch, prior knowledge of public prices, an undeclared alternate instrument, or future revisions in the source data. A repo alone supports reproducibility and declared sequencing. An independent custodian or genuinely future data would strengthen the unseen-data claim. Say “frozen, reproducible historical evaluation” and disclose how access was separated.

## 7 · Exact report schema

**INFERENCE.** Show every development and final statistic separately. Start both at the same stated capital, flat, with causal warm-up excluded from measured dates. Include a net passive comparison that a person could implement with this product and a flat/cash account under the same financing assumptions. Avoid claiming alpha solely from performance over zero. [Protocol][ahm] · [Lo][lo] · [Attribution][shap]

| Panel and rows | Required columns and formulas |
|---|---|
| Sample audit, one row per split | Start, end, sessions, warm-up count, missing or excluded dates with reasons, trial count, cutoff, source vintage, benchmark, annualization, cash and cost assumptions, code/data IDs. |
| Each calendar month, each year and total, per account | Opening equity, gross P&L, commission, spread, slippage, financing/borrow/roll if applicable, cash accrual, net P&L, ending equity, net return $E_{end}/E_{start}-1$, target, hit, benchmark return, gap in percentage points. Mark incomplete months. Record costs once, including those embedded in prices. |
| Profit target | Exact predeclared comparison, e.g. complete-month return $\ge\tau$. Hits / eligible months including flat months, median, best and worst month, largest shortfall, dollars or account currency. Distinguish average return from hit frequency. |
| Overall performance | Total compounded return $\prod(1+r_t)-1$, CAGR $(E_T/E_0)^{A/T}-1$ for positive ending equity, annualized daily standard deviation $\sqrt A\,sd(r)$, conventional Sharpe $\sqrt A\,\bar x/sd(x)$, net annual arithmetic excess $A\bar x$, individual 95% block interval and prespecified one-sided p. Undefined ratios marked N/A. |
| Trading activity | Closed round trips, wins / all closed trades after costs, losses, ties, average winner, average loser, mean P&L per completed trade, duration, invested days / all days, mean absolute exposure, turnover $\sum|\text{trade notional}_t|/E_{t-1}$ with summation over each fill. Split reversals into close and open. Disclose cost allocation and terminal liquidation. |
| Overall loss | Equity high-water mark $H_t=\max_{0\le u\le t}E_u$. Largest drawdown $\max_t(1-E_t/H_t)$, dates of peak, trough, recovery or unrecovered, worst day, minimum equity, overall limit definition, breach dates, actual overshoot and action taken. If limit is relative to starting capital, show that separately. Distinguish close-to-close and intraday evidence. |
| Trade loss | Ex ante size and planned loss including expected costs as fraction of pre-entry equity, limit, worst realized trade loss on same basis, breaches, gap loss, stops and forced liquidations. A daily bar may leave the order of stop and target unknown. Precommit pessimistic ordering and gap execution, never clip losses to the limit. |
| One row per factor | Hypothesis and data availability, full minus removed lift in annual percentage points, individual 95% interval, raw p, adjusted p, stand-alone or named-core lift, Shapley allocation, change in trade count, exposure, turnover and drawdown, changed-decision count, fake median and 5th–95th range, tail rank, interpretation. Distinguish hypothetical fake spread from a confidence interval. |
| Fixed stress cases | Base, twice the modeled friction and one extra execution delay. Report net excess, drawdown, target hits, breaches, trade count, changes in sign of factor lift and sensitivity to L. Do not select a new rule. |
| Trade evidence | Decision timestamp, latest input timestamp, factor vector and reasons, score, requested and filled position, action, fill time and price, cost components, stop, budget, exit reason, realized P&L, marked equity. Include STAY OUT decisions in the decision log. |

INFERENCE · Suggested verdicts are “higher on this sample”, “lower on this sample”, “no decisions changed”, and “positive evidence under the stated test” only when the declared inferential rule passes. If a factor was designed for risk reduction, state that and show the risk effect even when return fell. Do not silently replace the stated metric. A bootstrap cannot estimate an unobserved worst-case loss. [Protocol][ahm]

## Reproducing the synthetic research

**VERIFIED local.** Ran on Apple arm64, Apple clang 21.0.0, Python 3.13.15, NumPy 2.5.5, SciPy 1.18.1. The C++ standard library can transform pseudorandom draws differently on other platforms. See raw CSV counts for the exact recorded outputs. Use a temporary directory. No private or market data needed. No external data are sent by any simulation.

    python power.py
    python selection.py
    python attribution.py
    clang++ -std=c++17 -O3 -march=native placebo.cpp -o placebo
    ./placebo > placebo-replay.csv
    clang++ -std=c++17 -O3 -march=native stress.cpp -o stress
    ./stress > stress-replay.csv

The C++ experiment scenarios are 0 for all noise, 1 for F1 predictive, 2 for a predictive F1 with an identical F2. The counts labeled any_noise refer to the remaining independent input columns. Those columns need not have zero policy effect. Timing and paired tests are distinct. The power calculation generates power.csv in its current directory. Reference links and passages are logged in search-log.json.

## BUILD THIS

**INFERENCE estimates** assume that a working, deterministic daily engine already exists. These are incremental hours, not estimates for building a trading application. [Protocol][ahm] · [Holm][holm] · [Attribution][shap] · [Resampling][sb]

| Rank | Rule | Verification | Hours | Judge benefit |
|---|---|---|---:|---|
| 1 | Freeze boundaries and one policy. Hash the inputs and record the commit ID. | Future corruption leaves past unchanged. Tampered inputs fail. | 0.6 | Honest testing and auditability |
| 2 | Reconcile every fill and daily equity change. Export period, target and loss tables. | Hand-built gap, reversal, all-flat and risk-halt scenarios reconcile. | 1.0 | Direct rubric coverage |
| 3 | Cache 32 traced replays, removal, addition and Shapley on $A\bar x$. | Sum identity, duplicate and dummy fixtures, compare 120 orders. | 0.8 | Correlated-factor explanation |
| 4 | Geometric blocks on joint daily differences, basic interval and Holm. | Identical returns give no lift. Seed repeats. Noise and injected signal tests. | 0.8 | Shows uncertainty and multiplicity |
| 5 | Rotate each factor, rerun costs, show fake range, rank and matched exposure diagnostics. | Zero shift recovers real, constant signal ties, clone has no unique information. | 0.8 | Memorable falsification experiment |
| 6 | Add the power example, two stress cases and a failed hypothesis to the demo if one failed. | Verify a cost-only increase cannot increase profit on fixed fills. | 0.4 | Clear defense of limits |

## DO NOT BUILD

**INFERENCE.** Skip a composite score, separate DSR/PBO/SPA/Reality Check stack, CPCV for fixed rules, a fitted conditional market simulator, IID day shuffles as proof, and optimization over the 32 holdout rows. Avoid a fake discovery threshold, a promise of proof of never seeing public prices, and a claim that a stop guarantees the largest realized loss. [Protocol][ahm] · [Group tests][perm] · [Leakage counterexample][honest]

[ahm]: https://people.duke.edu/~charvey/Research/Published_Papers/P138_A_backtesting_protocol.pdf
[holm]: https://www.ime.usp.br/~abe/lista/pdf4R8xPVzCnX.pdf
[shap]: https://arxiv.org/pdf/2102.05799
[lo]: https://traders.studentorg.berkeley.edu/papers/The-Statistics-of-Sharpe-Ratios.pdf
[crt]: https://faculty.marshall.usc.edu/yingying-fan/publications/JRSSB-CFJL18_Supplementary.pdf
[boot]: https://www.ledoit.net/Robust_Sharpe_2008.pdf
[nw]: https://www.nber.org/system/files/working_papers/t0055/t0055.pdf
[sb]: https://users.ssc.wisc.edu/~bhansen/718/Politis%20Romano.pdf
[dsr]: https://www.davidhbailey.com/dhbpapers/deflated-sharpe.pdf
[pbo]: https://www.davidhbailey.com/dhbpapers/backtest-prob.pdf
[white]: https://users.ssc.wisc.edu/~behansen/718/White2000.pdf
[spa3]: https://bashtage.github.io/kevinsheppard.com/files/teaching/mfe/advanced-econometrics/Hansen.pdf
[rw]: https://users.ssc.wisc.edu/~behansen/718/RomanoWolf2005.pdf
[hlz]: https://people.duke.edu/~charvey/Research/Published_Papers/P118_and_the_cross.PDF
[bt]: https://people.duke.edu/~charvey/Research/Published_Papers/P120_Backtesting.PDF
[lucky]: https://people.duke.edu/~charvey/Research/Published_Papers/P146_Lucky_factors.pdf
[mp]: https://gwern.net/doc/economics/2016-mclean.pdf
[jkp]: https://research-api.cbs.dk/ws/portalfiles/portal/95651880/theis_ingerslev_jensen_et_al_is_there_a_replication_crisis_in_finance_publishersversion.pdf
[book]: https://studylib.net/doc/28388457/advances-ml-lopezdeprado
[skcode]: https://skfolio.org/_modules/skfolio/model_selection/_combinatorial.html
[iid]: https://arxiv.org/pdf/2505.06383
[honest]: https://arxiv.org/pdf/2608.27734
[minerva]: https://arxiv.org/pdf/2608.23808
[nber]: https://www.nber.org/papers/w34898
[nct]: https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.nct.html
[power]: https://support.minitab.com/en-us/minitab/help-and-how-to/statistics/power-and-sample-size/how-to/hypothesis-tests/power-and-sample-size-for-1-sample-t/methods-and-formulas/methods-and-formulas/
[perm]: https://arxiv.org/pdf/1411.7565
[tts]: https://journals.plos.org/plosbiology/article/file?id=10.1371%2Fjournal.pbio.3002758&type=printable
[shift]: https://arxiv.org/pdf/2012.06862
[git]: https://git-scm.com/docs/git-tag
[ancestry]: https://git-scm.com/docs/git-merge-base
[gh]: https://docs.github.com/en/actions/concepts/security/artifact-attestations
[rfc]: https://datatracker.ietf.org/doc/html/rfc3161
[verify]: https://git-scm.com/docs/git-verify-tag

