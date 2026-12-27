# Show Your Work

A five-factor currency trading system that must beat its own fakes.

Once a day, five factors vote on nine currencies against the US dollar. The system decides to BUY, SELL or STAY OUT and writes down why. Then each factor is replayed 999 times with its timing moved, to see whether the real one was better than luck.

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
```

`backtest` takes about 25 seconds and writes [the development report](reports/development.md). To see the page, you also need Node 22:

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
