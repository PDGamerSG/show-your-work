# How an order book scales, and where it stops

28 December 2026. Every link was opened. "Our view" marks reasoning. Our own code was not timed.

## 1. One writer for each book

Price-time priority needs one agreed order of events, so threads sharing a book must wait for each other. In the [Disruptor paper](https://lmax-exchange.github.io/disruptor/disruptor.html) (2011), 500 million counter increments took 0.3 seconds on one thread and 224 seconds on two threads sharing a lock.

Venues scale around that single writer:

- **Sequencer.** Every message gets one place in one stream. Jane Street's [exchange talk](https://www.janestreet.com/tech-talks/building-an-exchange/) adds a passive engine that runs the same stream.
- **Partitions.** [Eurex](https://www.eurex.com/resource/blob/48918/29de469336f30d21ea1b8e0225899b4c/data/presentation-insights-into-trading-system-dynamics.pdf) (September 2026) runs 12 partitions. A table, not a hash, maps products to them.
- **Replicated state machine.** Copies that read the same log stay equal. [Aeron's tutorial](https://github.com/real-logic/aeron/wiki/Cluster-Tutorial) warns about clocks, random numbers and unordered maps.
- **Snapshots.** [LMAX](https://martinfowler.com/articles/lmax.html) took one each night, and could restart and replay a day in under a minute.

We journal and replay on one machine. With no live copy, that is recovery, not failover.

## 2. Published numbers

These measure different things, so do not rank them.

| Source | Result | What was measured |
|---|---|---|
| [LMAX](https://martinfowler.com/articles/lmax.html), 2011 | 6 million orders a second | Business logic, one thread, 3 GHz server |
| [Disruptor](https://lmax-exchange.github.io/disruptor/disruptor.html), 2011 | 52 ns mean per hop | A queue between threads, not matching |
| [SIX](https://www.six-group.com/dam/download/the-swiss-stock-exchange/trading/trading-platform/x-stream-inet-performance-measurement-details.pdf), test date not stated | 10.6 µs average, 18.4 µs at 99% | Round trip from the network edge, 20,000 orders a second |
| [Eurex](https://www.eurex.com/resource/blob/48918/29de469336f30d21ea1b8e0225899b4c/data/presentation-insights-into-trading-system-dynamics.pdf), August 2026 | About 300,000 a second at the start of matching | Typical burst rate, one index future |
| [exchange-core](https://github.com/exchange-core/exchange-core), December 2026 | 21.8 million a second, 99% under 1 ms | Java, three books, 71% order moves, no network or journal |

The last is the project's own test. None of these predicts pure Python.

## 3. Data structures

M is the number of prices in use.

| Choice | New price | Best price | Weak point |
|---|---|---|---|
| Balanced tree | O(log M) | O(1) if remembered | Scattered memory |
| Heap | O(log M) | O(1) | Removing from the middle needs extra work (our view) |
| Array by tick | O(1) | Must search after a level empties | Wide, empty price ranges |
| Our sorted list | O(M) shift | O(1) | Many prices, changes far from the best |

A [well-known 2011 design](https://gist.github.com/halfelf/db1ae032dc34278968f8bf31ee999a25) (copy of a deleted post) uses a price tree, a linked list at each price and an order id map. Cancel is O(1). Ours is too, until a cancel empties a price and the list must shift.

**When does our list hurt?**

- Python says [insertion is O(n)](https://docs.python.org/3/library/bisect.html).
- The Sorted Containers author sees one plain list slow down [above ten thousand items](https://grantjenks.com/docs/sortedcontainers/implementation.html).
- A [C++ study](https://arxiv.org/pdf/2612.06326) (2026) found a sorted array 1.2 times slower than a tick array on a narrow book and 6 times slower on its widest, on one machine. It kept the best price at the front, so changes there moved the most data. We keep it at the end, the cheap end.

Our view: below a few thousand prices a side, Python's overhead should cost more than the shift. Measure 100 to 100,000 prices before saying so.

## 4. One hot symbol

More machines help many symbols, not one. Eurex says burst input can exceed capacity, and orders then queue. Venues:

- make the single path faster;
- move slower work, such as confirmations at Eurex, to separate processes;
- limit senders. [CME](https://cmegroupclientsite.atlassian.net/wiki/spaces/EPICSANDBOX/pages/457317540/Messaging+Controls) rejects a session's new orders above 1,500 in three seconds;
- can give a busy product its own partition, if a table places it (our view).

## 5. Render

**Today: a static site.** It has a [global CDN, free TLS and Brotli](https://render.com/docs/static-sites). Each browser runs its own book, so visitors add downloads, not matching work. The free Hobby plan includes [5 GB a month, then $0.15 a GB](https://render.com/docs/outbound-bandwidth). With no payment card, going over takes services down until next month. A local build folder is 30 MB. If every visitor fetched all of it, 5 GB would last about 170 visits. Measure a real one.

**A shared live book** needs a web service:

- [WebSockets](https://render.com/docs/websocket) work without a time limit. Connections go to a random instance, so several instances need routing by symbol.
- [Free services](https://render.com/docs/free) sleep after 15 quiet minutes, take about a minute to wake, and lose local files. The journal would vanish.
- The smallest paid instance is [$7 a month, plus $0.25 per GB of disk](https://render.com/pricing).
- A service with a [disk](https://render.com/docs/disks) has one instance and stops briefly at each deploy. Without one, [old and new instances overlap](https://render.com/docs/deploys), which risks two writers.

## 6. What to say

**Honest:**

1. "Different symbols can run on different cores, but one busy symbol cannot be split."
2. "After a crash, replaying the saved commands rebuilds the same book."
3. "The page scales because each visitor runs a private copy; it is not a shared market."

**Do not say:**

1. "It scales without limit."
2. "It is as fast as a real exchange", or LMAX numbers beside ours.
3. "Thousands can trade together on the site."

## Not verified

- CME's fees for heavy messaging: the pages did not load.
- Nasdaq's current speed for each engine: no official figure found.
- Where our list, journal and process split slow down.
