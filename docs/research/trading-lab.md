# Fifth round: what we took from the trading lab

28 December 2026, after the final result was known. The rules, the data and the engine were frozen, so this round could only add tests, tools and explanations.

The source is Online Trading Lab, an earlier project that tests ideas on Indian shares and funds with pretend money. We read all of its documents and the code of its main parts. We took ideas and wrote new code, because that project uses other prices, other costs and Indian tax.

## Feature by feature

| In the trading lab | Here | Where |
|---|---|---|
| About 1,200 variants of textbook rules, ranked on years they were not chosen on | A fixed list of textbook rules, traded with our own engine and costs | Lab, "Textbook rules" |
| Every January, use the rule with the best past | The same, over our years | "Textbook rules" |
| A luck test for the best of all tries | White's reality check over the whole list | "Textbook rules" |
| Machine learning that ranks shares | A small model refitted each January on earlier data only | "Textbook rules" |
| Holding times from one day to a year, and thirteen ways of selling | Our entries with other exits | "When to sell" |
| Seasons, and the turn of the month | Nine currencies by twelve months, and the days around a month end | "Seasons and rate news" |
| Does news tell the next days? | Central-bank rate changes, the one kind of news our files hold | "Seasons and rate news" |
| A league arm that adds nothing around planned events | Our system without new positions after a rate change | "Seasons and rate news" |
| The live safety layer: limits, stop file, account check, setup checker | An order desk for simulated orders, with planted faults, and `lab doctor` | "The order desk" |
| News cards, trust worked out from sources, a sceptic, a capped playbook, a locked diary | The same rules on made-up cards | "The news desk" |
| The written bar before any real money, and the band a next year should land in | The same for our system | "Before real money", [BEFORE_REAL_MONEY.md](../BEFORE_REAL_MONEY.md) |
| How to read results, and traps met | The same, with our own examples | [HOW_TO_READ_RESULTS.md](../HOW_TO_READ_RESULTS.md) |
| The register of experiments, failures included | The same | [EXPERIMENTS.md](../EXPERIMENTS.md) |

## What we left out, and why

| In the trading lab | Why it is not here |
|---|---|
| The forward league of rules against an AI, on new prices every night | The brief allows historical or simulated data only. The list before real money says what such a record would need |
| Orders through OpenAlgo and a broker's price feed | The same reason, and no part of this project should be able to place an order |
| Real news read by an AI each evening | It needs a live source, and articles may not be republished. The news desk uses made-up cards |
| Indian shares, funds, gold, options and minute prices | The brief asks for one product and one market. Most of those price files may not be republished |
| Delivery data, trade sizes, failed companies | They exist for shares, not for currencies |
| Indian trading charges and capital gains tax | They apply to shares and funds. Ours are the costs in [rules.toml](../../rules.toml) |
| Monthly saving plans and fund switching | They answer how to save, not when to trade |
| Large chart-reading models on rented computers | The lab found that they sorted better and earned no more. We have nine currencies, not 500 shares, to learn from |
| Costs by account size | We tried this in the third round. The answer depended on one assumption |

## What other people found

We ran ten web searches for this round. *Checked*: we opened the page. *Second hand*: we read a search summary only. Several sites refused automated reading. One summary named the wrong paper, which is why we opened what we could.

| Question | Source | What we did with it |
|---|---|---|
| Do textbook currency rules still work? | [Neely, Weller and Ulrich](https://files.stlouisfed.org/files/htdocs/wp/2006/2006-046.pdf): gains of the 1970s and 1980s were real, and fell in the early 1990s. Second hand | We expected most rules to lose here |
| How do you judge the best of many tries? | [White's reality check](https://users.ssc.wisc.edu/~bhansen/718/White2000.pdf) (2000). [Sullivan, Timmermann and White](https://www.fmg.ac.uk/sites/default/files/2020-11/dp303.pdf) (1998) used it on share-trading rules. Checked, first pages | One luck test over the whole list |
| What should stop a bad order? | [FIA, July 2024](https://fia.org/sites/default/files/2024-07/FIA_WP_AUTOMATED%20TRADING%20RISK%20CONTROLS_FINAL_0.pdf) and [the EU's rules for trading firms](https://ec.europa.eu/finance/securities/docs/isd/mifid/rts/160719-rts-6_en.pdf), article 15: size limits, price limits, a kill switch. Both checked | The checks at the order desk |
| Do currencies have seasons? | Notes from banks, such as [ING](https://think.ing.com/articles/dollar-fx-yearend-effect-november-buying-usd). It reports averages over 5 and 10 years and names no test. Checked | We test all 108 pairs and correct for it |
| Does a rate change keep moving the price? | The [Reserve Bank of New Zealand](https://www.rbnz.govt.nz/news-and-events/news/2024/09/financial-market-reaction-to-monetary-policy-surprises) finds a move within the hour, and little certainty after a week. Second hand | We measure the day itself and the days after |
| Does selling winners early help? | [A study of 43 million retail trades](https://www.nasdaq.com/articles/why-do-many-forex-traders-lose-money-here-number-1-mistake-2016-12-07): over half won, and the losses were larger. It comes from a broker. Second hand | We show the win rate beside the money |
| Can a record be locked? | [A chained log](https://dev.to/ezath/how-we-made-our-trading-signal-track-record-tamper-evident-with-a-sha-256-hash-chain-1f00) shows edits only against a copy that someone else holds. Second hand | The diary says so, and shows it |

## What people build at trading hackathons in 2026

From search summaries, so second hand. Entries at [lablab.ai](https://lablab.ai/ai-articles/lablab-hackathon-success-stories-part-2) and on GitHub often share four parts: a risk check with the last word, a written reason for each decision, a list of refused trades, and pretend trading on live prices. We had the first three. The fourth is outside the brief for the system itself. The [practice exchange](../EXCHANGE.md), a side room of the page, lets a visitor try it with made-up money.
