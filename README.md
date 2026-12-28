# TradeMaster

A five-factor currency trading system that must beat its own fakes.

Once a day, five factors vote on nine currencies against the US dollar. The system decides to BUY, SELL or STAY OUT and writes down why. Then each factor is replayed 999 times with its timing moved, to see whether the real one was better than luck.

**[Open the live page](https://trademaster.pallabdas.me)** · [The final report](reports/final.md) · [One-page summary](submission/one-page.pdf) · [The brief, line by line](docs/BRIEF.md) · [How it works](docs/DESIGN.md) · [AI log](docs/AI_LOG.md)

![The homepage: it made 12.4%, luck could explain it, drawn over five real factor curves in green and 25 fakes in blue](docs/images/first-screen.png)

The project was called Show Your Work until 28 December 2026. The `showwork` command and the files frozen before the final test keep the old name. The old address still works.

Built for Dumroo Hackathon 2026, Problem 1. The system and its test use past data only. No real money, not advice.

## The result

The final test ran once, on ten years we had kept locked.

| | Practice, 2005 to 2016 | Final test, 2017 to 2026 |
|---|---|---|
| Total return, after costs, above cash | -7.3% | **+12.4%** |
| Largest fall | -11.1% | -5.7% |
| Win rate | 38% of 568 trades | 48% of 382 trades |
| Holding all nine currencies, no skill | -18.2% | -19.7% |

In the words we fixed beforehand: **"We can't tell whether it makes money. The target is ruled out."** Ten good years are not enough to rule out luck. Four trades were still open when the test ended. Closing them at the last price made $53,698, which is 43% of the profit. [Receipt](final_receipt.json) · [What we said before looking](docs/PREREGISTRATION.md)

**Correction to the [report](reports/final.md), looked at after the result.** On 21 September 2026, closing the Australian dollar position raised net dollar exposure from 73.6% to 94.1%. Price changes alone would have left it below 75%. The same thing happened on 7 February 2019, up to 89.4%. The 75% limit applies to new positions. Exits are always allowed.

**Second correction.** [Our promises](docs/PREREGISTRATION.md) say they were written "before any result was computed". That is true for this system only. Before we wrote the rules, a research agent tried another idea, trading dollar-yen inside the Tokyo day, on 2008 to 2017. It lost 1.4% and we dropped it. One of those years, 2017, is also in our final test. The file is frozen, so we correct it here.

## How one decision is made

```mermaid
flowchart LR
  T[Trend<br>Has it been rising?] --> V
  C[Carry<br>Does it pay more interest?] --> V
  A[Value<br>Is it cheap?] --> V
  S[Storm<br>Is the market panicking?] --> V
  R[Crowd<br>Is a crowded bet breaking up?] --> V
  V{Add the votes} -->|+2 or more| B[BUY]
  V -->|-2 or less| L[SELL]
  V -->|anything else| O[STAY OUT]
  B --> G[Risk check<br>cut, refuse or pass]
  L --> G
  G --> F[Fill at the next<br>daily price, with costs]
```

A position closes when its net vote no longer leans its way, or at a stop five normal daily moves away. A trade plans to lose at most 0.5% of the balance at the stop. After a 6% fall the account trades at half size. After 12% it closes everything and waits. After 20% it stops for good.

Every decision is saved with its votes, its reason, its size and what would have changed it.

![One day: nine currencies, five votes each, the answer and the size](docs/images/one-day.png)

## Doubt it? Try these

Everything here is on the live page. The ones marked * were added after the final result. They changed no rule, trade or verdict.

| Your question | Where to look |
|---|---|
| Is a factor better than luck? | [The lineup](https://trademaster.pallabdas.me/#lineup): spot the real factor among its fakes |
| Why did it do that? | [One day](https://trademaster.pallabdas.me/#day): any day, any currency. Change a vote* and see the answer change |
| Why didn't you tune it until it made money? | [How to make the past look good](https://trademaster.pallabdas.me/#tuning)*: the best of 729 settings made 15.6% in practice, then lost 14.5% |
| Did it see the future? | [Try to catch it peeking](https://trademaster.pallabdas.me/#peek)*: the future is scrambled at 226 dates. No earlier decision changed. Two planted cheats were caught every time |
| Is it better than doing nothing clever? | [Results](https://trademaster.pallabdas.me/#results)*: with the same amount invested, we ended below three simple choices in practice and above all three in the final test |
| Did the risk rules save you? | [Crashes and limits](https://trademaster.pallabdas.me/#risk)*: mostly not. We held nothing in four of five crashes, because of the votes |
| Is it one lucky currency or year? | [Leaving one out](https://trademaster.pallabdas.me/#leaving-out)*: without any one currency it still made 9.8% to 12.9%. Its 9 best trades add up to the whole profit |
| Is it ready for real money? | [Before real money](https://trademaster.pallabdas.me/#ready)*: no. 3 of 12 checks are met |

<details>
<summary>15 more questions</summary>

| Your question | Where to look |
|---|---|
| Can I lose more than you planned? | [Your own trade](https://trademaster.pallabdas.me/#your-trade)*: draw a price and watch the size, stop and exit rules answer. In the final test, 9 of 382 trades lost more than planned |
| Would I do better? | [Your call first](https://trademaster.pallabdas.me/#calls)*: five hidden days, you against the system and a coin |
| Do you need all five factors? | [Pick your team](https://trademaster.pallabdas.me/#team)*: lock a team in, then open the final test |
| Is it only known currency factors? | [One bet or many](https://trademaster.pallabdas.me/#dollar)*: four plain baskets explain 12% of our monthly ups and downs. What is left could still be luck |
| How long would I have waited? | [The wait](https://trademaster.pallabdas.me/#waiting)*: 3.5 years in the middle case, before you were ahead for good |
| Do the big loss limits work? | [Bigger bets](https://trademaster.pallabdas.me/#fire-drill)*: our own bets never set off the 12% and 20% limits. At 3 times our bets, on the practice years, every limit fired, and the largest fall was 20.3%, not 36.0% |
| Where did the money go? | [Money](https://trademaster.pallabdas.me/#money): price, interest and costs, for each factor |
| Did it choose the right currencies? | [One bet or many](https://trademaster.pallabdas.me/#dollar)*: we found no sign of it. The dollar's direction made $202,010 before costs in the final test. Choosing between currencies lost $21,698 |
| What if your prices were worse? | [Worse fills](https://trademaster.pallabdas.me/#order-book)*: the final profit is gone when every order is 9 hundredths of a percent worse. Practice lost money anyway |
| Who is on the other side of a trade? | [The order book](https://trademaster.pallabdas.me/#order-book)*: made-up orders. Place one, or send one of our real orders, and see who you trade with |
| Would a textbook rule do better? | [Textbook rules](https://trademaster.pallabdas.me/#textbook)*: the best of 68 rules in practice made 16.2%, then lost 20.2%. None of the ten best made money later |
| Is there a better time to sell? | [When to sell](https://trademaster.pallabdas.me/#selling)*: 13 other ways, none clearly better or worse than ours |
| Do currencies have good months? | [Seasons and rate news](https://trademaster.pallabdas.me/#calendar)*: 8 of 108 stood out in practice. None stood out again |
| What stops a bad order? | [The order desk](https://trademaster.pallabdas.me/#desk)*: put a fault in a real order and send it. 9 of 14 kinds were stopped every time |
| Could news trade by itself? | [The news desk](https://trademaster.pallabdas.me/#news)*: made-up cards. News can make a position smaller, and never bigger |

</details>

![Tuning: the best settings in practice came almost last in the final test](docs/images/tuning.png)

## Try it yourself

[The dashboard](https://trademaster.pallabdas.me/dashboard/) holds everything in one place. Its tools use past data only. The practice exchange sits beside them and is not part of the test.

| Tool | What you can do |
|---|---|
| Overview | Walk through the years, one day at a time: balance, positions, votes and limits |
| Trades | Search all 950 trades. Each one has its bill, its votes and its reason |
| Build | Make your own rules. Practice years first, every try counted against luck, and the final years closed until you lock one system |
| Shock | Move the prices on any day and see the loss |
| Mix | Combine several systems and see if it helps |
| [Practice exchange](https://trademaster.pallabdas.me/dashboard/#/exchange) | Trade at simulated prices with fake money, look up past prices, or watch live ones |

Do you write Python? `uv run lab rule examples/rules/slow_average.py` tests a rule of your own the way we tested ours. [Add a rule in five minutes](docs/ADD_A_RULE.md).

## Set up

```bash
git clone https://github.com/PDGamerSG/trademaster && cd trademaster
```

You need Python 3.11 or newer and [uv](https://docs.astral.sh/uv/). No account, API key or internet is needed after this.

```bash
uv sync
uv run pytest
uv run showwork backtest
uv run showwork explain 2008-10-08 AUD
uv run showwork verify
uv run showwork drills
uv run showwork classroom
uv run afterwards peeking
uv run afterwards try decision.enter_votes=3
uv run orderbook demo
uv run lab doctor
uv run lab selling
```

`backtest` takes about half a minute and writes [the practice report](reports/development.md). `uv run showwork verify --period final` replays the final test and checks every saved decision, trade and balance. `afterwards` holds what we added after the final test. `peeking` scrambles the future and stops with an error if an earlier decision changes, in about a minute. `try` shows what a change would have done in the practice years, and changes nothing. `lab` repeats the tests of the Lab chapter, all of them or one by name, and `lab doctor` checks your setup. Put quotes around a list: `"trend.lookbacks=[10, 42, 126]"`.

To see the page, you also need Node 22:

```bash
cd web && npm ci && npm run dev
```

## Read next

- [Fifteen questions a judge may ask](docs/QUESTIONS.md), each with a short answer and its proof
- [Making a small change](docs/CHANGING_IT.md), with the result to expect
- [Design](docs/DESIGN.md): how it works and what we left out
- [The order book](docs/ORDER_BOOK.md): how buyers and sellers meet, explained in a minute. A teaching model, not part of the test
- [The experiment register](docs/EXPERIMENTS.md): every test in the Lab, failures included
- [Before any real money](docs/BEFORE_REAL_MONEY.md), and [how to read the results](docs/HOW_TO_READ_RESULTS.md)
- [The practice exchange](docs/EXCHANGE.md): trade nine currencies at simulated prices with fake money, look up any real price our test used, or watch live prices. A side room, not part of the test
- [The five factors, and the best case against each](docs/FACTORS.md)
- [What we said before looking](docs/PREREGISTRATION.md)
- [Data and sources](data/README.md)
- [What we read, and what we did with it](docs/research/README.md)
- [AI log](docs/AI_LOG.md)
