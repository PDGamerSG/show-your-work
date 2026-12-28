# How a real order book behaves

Read on 28 December 2026. Every link was opened. Points marked "our reasoning" have no source. Gaps are listed at the end.

## 1. Who trades first

**Price-time (FIFO):** the best price goes first. At the same price, the oldest order goes first.

**Pro-rata:** the best price still goes first. At that price, everyone shares the trade by order size. Shares are rounded down, so [CME may hand out the leftover lots by time](https://cmegroupclientsite.atlassian.net/wiki/spaces/EPICSANDBOX/pages/457218479/Supported+Matching+Algorithms).

| Venue | Rule |
|---|---|
| [LMAX, currencies](https://www.lmax.com/documents/LMAXExchange-MTF-Rulebook.pdf) | Price-time (rule 14.1, 2021 edition) |
| [London](https://www.lseg.com/content/dam/lseg/en_us/documents/londonstockexchange-backup/mit201-guide-to-the-trading-system.pdf) | Price, then shown before hidden, then mostly time (guide 15.9, section 5.8) |
| [Eurex](https://www.eurex.com/ex-en/trade/order-book-trading/matching-principles) | Time, pro-rata or a mix. [Euribor futures use pro-rata](https://www.eurex.com/ex-en/find/news-center/news/what-actually-is-pro-rata-matching-160352) |
| CME | Varies by product. [Databento](https://databento.com/blog/cme-matching-algorithms-explained), second hand, lists S&P 500 and crude oil futures as FIFO |

## 2. Price and place in line

A trade prints at the **resting order's price**. [London](https://www.lseg.com/content/dam/lseg/en_us/documents/londonstockexchange-backup/mit201-guide-to-the-trading-system.pdf) (5.8) and a [research survey](https://ar5iv.arxiv.org/html/1012.0349) agree. A buyer willing to pay 105 who meets a seller at 101 pays 101.

| Change | Place in line |
|---|---|
| New price, better or worse | Lost |
| Larger size | Lost |
| Smaller size | Kept |

[CME](https://cmegroupclientsite.atlassian.net/wiki/spaces/EPICSANDBOX/pages/457414497), London (table 9) and [Nasdaq](https://www.sec.gov/file/exhibit-5-4802) (rule 4756, 2022 filing) agree.

## 3. Order types

- **Market:** takes the best prices until filled. Venues differ on the rest. London does not let it wait during normal trading. CME stops it at a price limit, then [the rest waits there](https://cmegroupclientsite.atlassian.net/wiki/spaces/EPICSANDBOX/pages/457087412/Order+Types+for+Futures+and+Options).
- **IOC:** trades what it can now and cancels the rest. CME calls it [Fill and Kill](https://cmegroupclientsite.atlassian.net/wiki/spaces/EPICSANDBOX/pages/457218264/Order+Qualifiers).
- **FOK:** all now, or nothing.
- **Post-only:** must wait. Eurex calls it [Book-or-Cancel](https://www.eurex.com/ex-en/trade/order-book-trading/order-types) and deletes the whole order if any part would trade on entry. A later change can still make it trade.

## 4. Trading with yourself

The usual choices are: cancel the resting order, cancel the incoming order, or reduce or cancel both.

- **CME:** [cancels the resting order](https://cmegroupclientsite.atlassian.net/wiki/spaces/EPICSANDBOX/pages/457640025/CME+Globex+Self-Match+Prevention) by default. The incoming order carries on.
- **Eurex:** [the same default since 1 December 2025](https://www.eurex.com/ex-en/find/circulars/Eurex-Readiness-Newsflash-T7-Release-14.0-Activation-of-Self-Match-Prevention-Enhancements-4813418). Before that, both were cut.
- **London:** optional. The member must choose. It does not work for FOK or in auctions (3.10).

So cancelling the resting order is common, not universal.

## 5. What must always be true

A [paper with machine-checked proofs](https://arxiv.org/pdf/2210.05447) names three rules:

1. **No crossed book.** The best buy is below the best sell.
2. **Price-time priority.** No order trades ahead of a better or earlier one.
3. **Conservation.** Size is never created or lost.

It proves that these three fix the output. Two correct engines must agree. So comparing a fast book with a slow, simple one is a strong test. The proof does not cover self-trade rules, so test those separately.

Useful extra checks (our reasoning): no empty price levels, totals equal the sum of their orders, and the same commands always give the same events.

Common bugs:

- Two live orders with one id, or handing out the live book instead of a copy. [One engine's author fixed both](https://dev.to/iwtxokhtd83/four-bugs-that-would-break-a-matching-engine-in-production-4ekg).
- A fill arriving while a change is on its way. CME offers [a guard against overfilling](https://cmegroupclientsite.atlassian.net/wiki/spaces/EPICSANDBOX/pages/457574507/iLink+Order+Cancel-Replace+and+In-Flight+Mitigation).
- Our reasoning: decimal prices, FOK counting your own orders, FOK trading before it checks, and a price change that crosses but does not trade.

## 6. Auctions and fixings

A call auction collects orders without matching them. Then everyone trades at **one price**. London (7.2.4) picks the price with the most volume, then the smallest imbalance, then market pressure, then a reference price.

**Careful:** our data is not an auction. The [ECB](https://www.ecb.europa.eu/stats/pdf/exchange/Frameworkfortheeuroforeignexchangereferencerates.en.pdf) sets its rates once a day from firm quotes and trades on the major platforms (2.5). When it uses quotes, it takes the middle. The rates are for information, not for trading. Like an auction, it gives one price. Unlike one, nobody trades in it.

## 7. Questions about order matching

**Why does the resting order set the price?** It was a public offer, and the newcomer accepted it. The newcomer may get a better price than their limit, never a worse one.

**Why time, not size?** It rewards the first person to offer a price. Some futures share by size instead, so this is a choice.

**What if a market order empties the book?** It trades what is there and we cancel the rest. CME instead stops it at a price limit, which protects traders from terrible prices.

**How do you know it is correct?** Three rules decide every answer: no crossed book, fair order, and no lost size. We test them after random commands and compare with a slow, simple version.

**Did your backtest use this book?** No, it uses one ECB rate a day, which has no queue. The book teaches how trades happen and why large orders cost more.

**What is missing compared with a real exchange?** Hidden orders, auctions, price limits and network delays, among others. We left them out to keep it simple.

## Not verified

- **NSE India:** its pages did not load. Search extracts disagreed on its self-trade default, so do not quote one.
- **Nasdaq:** we did not find its self-trade default or post-only text.
- **LMAX:** its rulebook does not explain IOC, FOK or post-only.
