"""Does the result hang on one thing? Leave out one currency, one year or a few trades.

Every choice is written down, so nobody can pick the kindest one and show it alone.
"""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import replace

import numpy as np

from showwork.engine import prepare, run
from showwork.evidence import block_bootstrap
from showwork.metrics import FIXINGS_A_YEAR, yearly_return
from showwork.study import Replay, total_return
from showwork.types import CURRENCIES

FEW = 10  # how many of the best and of the worst trades to leave out


def without_currency(replay: Replay, rules: dict) -> list[dict]:
    """Trade the whole period again, nine times, with one currency's votes set to zero."""
    ready = prepare(replay.market, rules)
    rows = []
    for column, currency in enumerate(CURRENCIES):
        vote = replay.votes.vote.copy()
        vote[:, column] = 0
        votes = replace(replay.votes, vote=vote)
        result = run(replay.market, votes, rules, replay.start, replay.end, prepared=ready)
        rows.append(
            {
                "currency": currency,
                "total_return": round(total_return(result), 5),
                "trades": len(result.trades),
            }
        )
    return rows


def yearly_range(daily: np.ndarray, rules: dict) -> dict:
    """The yearly average, and the range that holds 95% of the redrawn averages."""
    low, high, _ = block_bootstrap(daily, rules)
    return {
        "yearly": round(yearly_return(daily), 5),
        "low": round(float(low[0]) * FIXINGS_A_YEAR, 5),
        "high": round(float(high[0]) * FIXINGS_A_YEAR, 5),
    }


def without_year(replay: Replay, rules: dict) -> list[dict]:
    """Cut one calendar year out of the daily returns. Nothing is traded again."""
    year_of = np.array([day.year for day in replay.result.dates])
    daily = replay.result.returns
    return [
        {"year": int(year), **yearly_range(daily[year_of != year], rules)}
        for year in np.unique(year_of)
    ]


def without_trades(profits: Iterable[float]) -> dict:
    """Leave out the best and the worst trades. This adds up profits and trades nothing again."""
    ranked = np.sort(np.array(list(profits), dtype=float))[::-1]  # the best trade first
    running = np.cumsum(ranked)
    net = float(running[-1]) if len(ranked) else 0.0
    # The best trades that together reach the whole profit. A loss has no profit to reach.
    needed = int(np.argmax(running >= net)) + 1 if net > 0 else None
    return {
        "count": len(ranked),
        "net": round(net, 2),
        "make_up_profit": needed,
        "left_out": FEW,
        "without_best": round(float(ranked[FEW:].sum()), 2),
        "without_worst": round(float(ranked[:-FEW].sum()), 2),
        "without_both": round(float(ranked[FEW:-FEW].sum()), 2),
    }


def leaving_out(replay: Replay, rules: dict) -> dict:
    result = replay.result
    return {
        "whole": {
            "total_return": round(total_return(result), 5),
            "trades": len(result.trades),
            **yearly_range(result.returns, rules),
        },
        "currencies": without_currency(replay, rules),
        "years": without_year(replay, rules),
        "trades": without_trades(trade.net_pnl for trade in result.trades),
    }
