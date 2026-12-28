# Questions about the system

Each answer links to the evidence. “Practice” covers 2005 to 2016. The “final test” covers 2017 to 2026.

### 1. Why these five factors?

Each one has a plain reason why it might work, and we list the best case against it. Trend, Carry, Value and Storm come from published research, and Crowd is our own rule. Storm only switches Carry off, so it is really four opinions and one switch.

**Proof:** [the five factors](FACTORS.md), [`cast_votes`](../src/showwork/factors.py#L80)

### 2. Why currencies?

BUY, SELL and STAY OUT all make sense, because every trade swaps one currency for another. The data is official and may be republished, so you can repeat every number offline. We did not pick them because we expected to win.

**Proof:** [why currencies](DESIGN.md#why-currencies), [data and terms](../data/README.md)

### 3. What does each verdict mean?

"Better than luck" means fakes rarely do as well: 5% or less, after correcting for five tries. "No better than luck" means the real factor is no better than the middle fake. "Can't tell" is everything between.

**Proof:** [`verdict`](../src/showwork/evidence.py#L283), [the lineup](https://trademaster.pallabdas.me/#lineup)

### 4. You made 12.4% and beat 988 of 999 fakes. Why say luck could explain it?

They are two questions: did our dates beat wrong dates, and is the average profit above zero? Our dates beat 988 of 999 fakes, but the likely yearly average is -0.4% to +2.8%, which includes zero. In practice we lost 7.3% and beat only 476 of 999, so one good period does not settle it.

**Proof:** [final report](../reports/final.md#the-whole-system-against-its-fakes), [practice report](../reports/development.md#the-whole-system-against-its-fakes), [both tests](https://trademaster.pallabdas.me/#results)

### 5. Did you reach your target?

No. We aimed for 0.33% a month, and 31 of 120 months reached it. Even the top of our likely range, 2.8% a year, is below the 3.96% that the target needs.

**Proof:** [claims made before looking](../reports/final.md#claims-made-before-looking), [how we said we would read it](PREREGISTRATION.md#how-we-will-read-the-final-test)

### 6. How do you choose the size of a trade?

We take the smallest of three sizes: a 0.5% loss at the stop, a 2% loss in a sudden jump, or 30% of the balance. Calm currencies get larger trades and wild ones get smaller trades. Limits on the whole account can then cut or refuse the order.

**Proof:** [`wanted_size`](../src/showwork/risk.py#L9), [`room`](../src/showwork/risk.py#L38)

### 7. What stops a run of losses?

After a 6% fall we trade at half size, after 12% we close everything and wait, and after 20% we stop for good. The final test fell 5.7% at most, so it never tested them. So we made the bets three times as large on the practice years: every limit fired, and the largest fall was 20.3%. We also switched off one rule at a time: without the cut to half size, practice would have fallen 13.7%, not 11.1%.

**Proof:** [`Ladder`](../src/showwork/risk.py#L53), [bigger bets](https://trademaster.pallabdas.me/#fire-drill), [one rule off](https://trademaster.pallabdas.me/#rules-off)

### 8. What if every position jumps against you at once?

If each had made its worst assumed jump at the same moment, we would have lost at most 14.1% of the balance, on 29 October 2026. The 2% jump limit is for each trade, and no rule covers all of them together. That is a known weak point.

**Proof:** [one bet or many](https://trademaster.pallabdas.me/#dollar), [known weak points](DESIGN.md#known-weak-points)

### 9. Are your costs real? What if your prices were worse?

They are estimates based on published spreads: 2 to 5 hundredths of a percent for each order, plus 0.5% a year on open positions. At twice the trading costs the final test still made 9.3%. If every order were filled 9 hundredths of a percent worse, that profit would be gone.

**Proof:** [`[costs]` in rules.toml](../rules.toml), [if trading cost more](../reports/final.md#if-trading-cost-more), [worse fills](https://trademaster.pallabdas.me/#order-book)

### 10. Could it see the future?

We decide at one daily price and trade at the next, using only what was published by then. We scrambled the future at 226 dates, and no earlier decision changed. Two cheats that we planted were caught every time.

**Proof:** [time order](DESIGN.md#time-order), [`settle`](../src/showwork/engine.py#L184), [try to catch it peeking](https://trademaster.pallabdas.me/#peek)

### 11. Was the final test really unseen?

The code refused those years until the rules were frozen, and the test ran once, on GitHub's machine. One year overlaps: an earlier experiment on dollar-yen used 2008 to 2017, lost 1.4% and was dropped, and no setting came from it. Without 2017 the yearly average falls to +0.92%, with a 95% range of −0.73% to +2.54%. This is a check after the result. The files were in the repository all along, so the lock cannot prove that nobody looked.

**Proof:** [freeze.json](../freeze.json), [receipt](../final_receipt.json), [the correction](../README.md#two-checks-after-the-result), [known weak points](DESIGN.md#known-weak-points)

### 12. What did AI do, and what did it get wrong?

AI helped with research, implementation, testing and review. We withdrew Storm’s “Better than luck” verdict because its simulated alternatives were too easy to beat. The frozen report also attributed the peak dollar exposure to price changes alone. We later found two cases where closing an Australian dollar position pushed exposure above 75%.

**Proof:** [AI log](AI_LOG.md), [the correction](../README.md#two-checks-after-the-result)

### 13. Explain the order book in one minute.

The best price trades first, and at the same price the first to come is the first served. The waiting order sets the price, so a large order eats further into the book and pays more. Ours is a teaching model with made-up orders, and the backtest does not use it.

**Proof:** [the order book](ORDER_BOOK.md#explain-it-in-one-minute), [`_match`](../src/orderbook/book.py#L148), [try it](https://trademaster.pallabdas.me/#order-book)

### 14. Can you change something now?

Yes: `uv run afterwards try decision.enter_votes=3` asks for three votes, not two. Practice then loses 3.0% on 82 trades, not 7.3% on 568. It takes a few seconds and writes no file.

**Proof:** [making a small change](CHANGING_IT.md), [`try_changes`](../src/afterwards/whatif.py)

### 15. What did you leave out?

Machine learning in the system, because twelve years is too little data to fit weights we could defend. Stops inside the day, because we have one price a day. Broker orders, because this is research on past data, and 3 of our 12 checks for real money are met.

**Proof:** [left out on purpose](DESIGN.md#left-out-on-purpose), [before any real money](BEFORE_REAL_MONEY.md)
