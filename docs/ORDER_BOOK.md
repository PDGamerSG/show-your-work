# The order book

An order book is the list of people waiting to buy and sell one thing. A trade happens when a new order meets a waiting one.

**It is a teaching model with made-up orders.** The backtest does not use it. That test has one European Central Bank price a day and charges a fixed cost. We added the book after the final result, and it changed no rule, trade or verdict.

[Try it on the page](https://trademaster.pallabdas.me/#order-book), or run `uv run orderbook demo`.

## Explain it in one minute

> Ana wants to sell at 1.1001. Ben joins her at the same price, a moment later. Esha asks for more, 1.1002.
>
> I buy 20. The best price goes first, so I start with Ana and Ben. Ana came first, so she trades first. They have only 15 between them. The other 5 come from Esha, at her worse price.
>
> That is the whole idea: best price first, then first come, first served. A larger order eats further into the book, so it pays more.

## The rules

1. **Best price first.** The lowest seller, or the highest buyer.
2. **Then first come, first served.** This is called price-time priority. Some markets share a trade by size instead.
3. **The waiting order sets the price.** If you would pay 1.1005 and someone waits to sell at 1.1001, you pay 1.1001.

| Order | What it does with the part that cannot trade now |
|---|---|
| Limit | Waits in the book at your price |
| Market | Has no price limit. Cancelled when the book is empty |
| IOC, "now or cancel" | Cancelled |
| FOK, "all or nothing" | Nothing trades at all unless everything can |
| Post-only, "only wait" | Refused if any of it would trade at once |

Three design choices affect how orders match.

- **Changing an order.** A smaller size keeps its place in line. A new price or a larger size goes to the back, and may trade at once.
- **Trading with yourself.** The older order is cancelled and the new one carries on. CME does this by default. London makes each member choose.
- **An order bigger than the book.** We trade what is there and cancel the rest. CME stops a market order at a price limit instead.

Sources are in [the research note](research/order-book.md).

## One real order

The page can send one order from the backtest into the made-up book. On 14 April 2021 the system sold 226,156 euros, worth $270,573. That is its largest euro order in the final test.

- **Our test charged $54.11:** 2 hundredths of a percent, at any size.
- **The made-up book charges $12.30:** 0.45 hundredths of a percent, for this size, rounded up to 3 lots.

This does not show that our charge is fair. We made the book up.

Our test fills every order at one European Central Bank rate a day. Such a rate has no line and no size, so it cannot show that a larger order pays more. The bank [strongly discourages](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html) trading on it. So the page also asks how much worse our fills could get. In the final test the profit is gone at 9 hundredths of a percent on every order, on top of the 2.5 we charge on average.

## How it is built

| Part | What it holds | Why |
|---|---|---|
| Orders by id | id -> order | A cancel finds its order in one step |
| A queue at each price | Oldest first, a linked list with a hash map | The first in line, or any order, comes out in one step |
| Prices in use | A sorted list, best price last | The best price is read in one step |

Prices are whole ticks and sizes are whole numbers, so nothing is rounded.

| File | Job |
|---|---|
| [types.py](../src/orderbook/types.py) | Orders, commands and events |
| [book.py](../src/orderbook/book.py) | One book. `_match` is the heart of it |
| [exchange.py](../src/orderbook/exchange.py) | Many books, shared out between workers |
| [journal.py](../src/orderbook/journal.py) | Save first, then match. Rebuild after a crash |
| [cost.py](../src/orderbook/cost.py) | What an order of a given size would pay |
| [order-book.ts](../web/src/lib/order-book.ts) | The same rules again, for the page |

## How do we know it is right?

- **A second, slow book.** It keeps one list and sorts it every time. After each of 16,000 random commands, both books must show the same trades and the same lines.
- **Rules that must always hold.** No buyer at or above a seller, no empty price, and every total equals its orders. Size is never created or lost.
- **Two languages.** The page's book replays 1,500 commands and must give the same events as the Python book, one by one.
- **Crashes.** We cut the last line of the journal in half and open it again. The books must match a worker that never stopped.

```bash
uv run pytest tests/test_orderbook.py
```

## Does it scale?

**More symbols: yes.** No book ever looks at another. Each symbol belongs to one worker, so there are no locks. Adding a worker moves only the symbols that it takes over. The tests check that the number of workers never changes a result.

**One busy symbol: no.** Its orders must be matched one after another. That is true of real exchanges too. They make that one path faster. More machines do not help.

**More visitors: yes.** Each visitor's browser runs its own private book. It is not a shared market.

`uv run orderbook speed` measures it. One run on a 10-core laptop that was busy with other work:

| Workers | Commands a second | Busiest worker |
|---|---|---|
| 1 | 679,000 | 64 of 64 symbols |
| 2 | 1,216,000 | 35 |
| 4 | 2,155,000 | 20 |
| 8 | 3,153,000 | 14 |

One command took 1.5 microseconds in the middle case and 6.8 at the 99th percentile. Adding and cancelling at a new price took 2.4 microseconds with 100 prices in use, and 35 with 100,000.

These numbers are for made-up orders in memory. They leave out the journal and any network, so they must not be set beside a real exchange's.

## Left out

- A live market that visitors share. It needs a server that never sleeps, accounts and limits on how fast each person may send orders.
- A standby copy that takes over at once. After a crash we replay the journal, which takes time.
- Moving a symbol's saved orders between workers. `exchange.py` decides who gets it, but nothing moves the files.
- Protection against sending the same order twice. An id can be used again once its order is finished.
- Real depth. [Our note on fills](research/fills.md) says what we found: our largest order in the final test, $274,651, is small beside the euro's best price in 2012.
