# Show Your Work

A five-factor currency trading system that must beat its own fakes.

Once a day, five factors vote on nine currencies against the US dollar. The system decides to BUY, SELL or STAY OUT and writes down why. Then each factor is replayed 999 times with its timing moved, to see whether the real one was better than luck.

## The result

The final test ran once, on ten years we had kept locked.

| | Practice, 2005 to 2016 | Final test, 2017 to 2026 |
|---|---|---|
| Total return, after costs, above cash | -7.3% | **+12.4%** |
| Largest fall | -11.1% | -5.7% |
| Win rate | 38% | 48% |
| Holding all nine currencies, no skill | -18.2% | -19.7% |

In the words we fixed beforehand: **"We can't tell whether it makes money. The target is ruled out."** Ten good years are not enough to rule out luck. [Full report](reports/final.md) · [Receipt](final_receipt.json) · [What we said before looking](docs/PREREGISTRATION.md)

**Correction to the [report](reports/final.md), looked at after the result.**
On 21 September 2026, closing the Australian dollar position raised net dollar exposure from 73.6% to 94.1%.
Price changes alone would have left it below 75%.
The 75% limit applies to new positions. Exits are always allowed.

Live page: https://showyourwork.pallabdas.me

Built for Dumroo Hackathon 2026, Problem 1. Past data only, no real money, not advice.

## Set up

You need Python 3.11 or newer and [uv](https://docs.astral.sh/uv/). No account, API key or internet is needed after this.

```bash
uv sync
uv run pytest
uv run showwork backtest
uv run showwork explain 2008-10-08 AUD
uv run showwork verify
uv run showwork drills
uv run showwork classroom
uv run afterwards tuning
uv run afterwards try decision.enter_votes=3
```

`backtest` takes about half a minute and writes [the practice report](reports/development.md). `uv run showwork verify --period final` replays the final test and checks every saved decision, trade and balance. `afterwards` holds what we added after the final test. `tuning` replays 729 mixes of settings in both periods, in about a minute. `try` shows what a change would have done in the practice years, and changes nothing. Put quotes around a list: `"trend.lookbacks=[10, 42, 126]"`.

To see the page, you also need Node 22:

```bash
cd web && npm ci && npm run dev
```

## Read next

- [Design](docs/DESIGN.md): how it works and what we left out
- [The five factors, and the best case against each](docs/FACTORS.md)
- [What we said before looking](docs/PREREGISTRATION.md)
- [Data and sources](data/README.md)
- [What we read, and what we did with it](docs/research/README.md)
- [AI log](docs/AI_LOG.md)
