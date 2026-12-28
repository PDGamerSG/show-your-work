# How currency orders really get filled

Read 28 December 2026. 1 bp is one hundredth of a percent. "Half-spread" is the distance from the middle price to the price you pay. Our one-way cost stands for it.

## 1. Is there one central order book?

No.

- EBS and Reuters Matching (now LSEG) are the two main order books between dealers. There are also [more than 30 other venues and more than 20 dealers' own platforms](https://www.bis.org/publ/qtrpdf/r_qt2212y.htm).
- EBS has led in EUR, JPY and CHF. Reuters has led in [GBP, AUD, CAD and the Scandinavian currencies](https://pages.stern.nyu.edu/jhasbrou/Research/Hasbrouck-Levich%20v25.pdf).
- Dealers match [more than 80% of customer trades inside their own books](https://www.bis.org/publ/qtrpdf/r_qt2512v.htm) (2025). This is internalisation.
- With "last look", a dealer can [accept or reject a request after quoting a price](https://www.globalfxc.org/docs/gfxc_report_last_look.pdf).

**Share through order books.** The main dealer books carry [a small fraction of spot volume](https://www.bis.org/publ/work1094.pdf), but still lead prices. Anonymous venues, mostly order books, had [about 14% of all currency turnover in April 2022, down 7 points](https://www.ecb.europa.eu/paym/groups/pdf/fxcg/2022/20221207/Item_4_Presentation_by_BIS.pdf). That includes swaps and forwards. We found no official spot-only share.

## 2. Spread, depth and order size

| Pair | Venue and date | Half-spread | Size at the best price, one side |
|---|---|---|---|
| EUR/USD | [EBS, March 2012](https://arxiv.org/pdf/1307.5440) | about 0.35 to 0.5 bp | about €2 million, read off a chart |
| GBP/USD | [Reuters, 2012 to 2015](https://www.fca.org.uk/publication/occasional-papers/op63.pdf) | 0.99 bp | about £3.1 million |
| AUD/USD | Same | 1.36 bp | about A$5.3 million |

The Reuters paper adds both sides together, so we halved its depth. In the EUR/USD chart, each further tenth of a pip held about €1.1 to 1.4 million, with €2.7 million one pip away.

We found no exact depth for JPY, none for CHF, CAD, NZD, SEK or NOK, and nothing recent for any pair. CME's newer EBS pages would not open.

**Is $300,000 small?** Yes. It is even too small for the main venues. The minimum is [1 million of the base currency on EBS](https://www.federalreserve.gov/econres/feds/files/2020051pap.pdf) (paper covers 2008 to 2017) and [1 million on Reuters Matching](https://www.fca.org.uk/publication/occasional-papers/op63.pdf) (2012 to 2015). We could not check current rulebooks. An account like ours would use a bank or broker.

## 3. Can anyone trade at the ECB rate?

We found no way to be sure of it. The ECB says using the rates for transactions is ["strongly discouraged"](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html).

The [ECB framework](https://www.ecb.europa.eu/stats/pdf/exchange/Frameworkfortheeuroforeignexchangereferencerates.en.pdf) (June 2026) says:

- Rates are set around 14:10 CET and published around 16:00. The market may have moved by then.
- They come from firm quotes and, where available, trades on major platforms.
- When quotes are used, the rate is the middle of bid and ask. A real buyer pays more.

All rates are against the euro. Our dollar prices for the other eight currencies are one ECB rate divided by another.

## 4. Are our costs kind, fair or harsh?

| Group | We charge | Half-spreads found | Verdict |
|---|---|---|---|
| EUR JPY GBP CHF CAD | 2 bp | 0.2 to 0.5 in 2016; 0.7 to 1.7 in 2010; broker 0.4 to 1.2 | Harsh, most of all for EUR and JPY. Near fair for CAD in 2010 |
| AUD NZD | 3 bp | AUD 0.5, NZD 0.7 in 2016; 1.4 and 2.8 in 2010; broker 0.7 and 1.5 | Harsh for AUD. Fair to harsh for NZD |
| SEK NOK | 5 bp | 2.0 and 2.4 on average, 2008 to 2013; broker about 2.6 to 3.7 | Somewhat harsh. Thinnest evidence |

Sources: [April medians of indicative quotes](https://pages.stern.nyu.edu/jhasbrou/Research/Hasbrouck-Levich%20v25.pdf); [2008 to 2013 averages](https://pages.stern.nyu.edu/~jh4/SternMicroMtg/Old/SternMicroMtg2015/Papers/4ExEvans.pdf), from a retail broker's data; [IG's published averages](https://www.ig.com/uk/forex-mt4-product-details), mostly late 2020. We halved the spreads and converted IG's points to bp ourselves.

Two warnings:

- **Who you are matters.** At one large bank in 2012, private clients paid an average EUR/USD spread of [38.7 bp, against 0.7 bp for hedge funds](https://ediss.sub.uni-hamburg.de/bitstream/ediss/12277/1/Dissertation%20Kathitziotis%2027022026.pdf). For such clients, 2 bp is very kind.
- **Before 2010** we charge 4, 6 and 10 bp. That is above every spread in the table. We found no daily spreads for the 2008 crisis, so the worst days are unknown.

## 5. When does walking the book matter?

Our own sums, from old depth and a 30% order.

- **Walking starts** when an order is bigger than the best price holds. That is an account of roughly $9 million for EUR/USD (2012), and $16 million for GBP/USD and AUD/USD (2012 to 2015).
- **Walking costs more than we assume** much later. In the 2012 EUR/USD chart, about €16 million sat within one pip. Taking it all would cost about 0.8 bp, half-spread included. That needs an account near $70 million, and is still under 2 bp.
- So for EUR/USD the answer is somewhere above $70 million, on 2012 depth. The exact point, and every other pair, is **unknown**.

## 6. What we must not claim

- That the made-up book shows real orders, depth or venues, or proves our costs.
- That our backtest was filled from a book. It used the ECB rate plus a fixed cost.
- That currencies have one book, or that we could send $300,000 to EBS or trade at the ECB rate.
- That the size shown is always there. Quotes get cancelled, and depth can vanish in a crisis.

Suggested label: made-up orders, not market data, not used in our results.
