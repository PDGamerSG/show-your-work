"""How much worse could every fill be before the profit is gone?

Nobody can count on trading at the European Central Bank's rate. Here every order is filled a
little worse, on top of the costs we already charge, and the whole period is traded again.
"""

from __future__ import annotations

import numpy as np

from showwork.engine import prepare, run
from showwork.study import Replay, total_return
from showwork.types import CURRENCIES, Market, Trade

STEPS = range(21)  # hundredths of a percent, for each order


def worse_fills(replay: Replay, rules: dict) -> dict:
    market = replay.market
    price = np.array(prepare(market, rules).price)
    rows = []
    for extra in STEPS:
        prepared = prepare(market, rules)
        prepared.fee = (np.array(prepared.fee) + price * extra / 10_000).tolist()
        result = run(market, replay.votes, rules, replay.start, replay.end, prepared=prepared)
        rows.append({"extra": extra, "total_return": round(total_return(result), 6)})

    result = replay.result
    if rows[0]["total_return"] != round(total_return(result), 6):
        raise RuntimeError("Without a change the result must be the published one")
    traded = sum(size * value for t in result.trades for size, value in _orders(t, market))
    first_loss = next((r["extra"] for r in rows if r["total_return"] <= 0), None)
    return {
        "charged": round(float(result.costs.sum()) / traded * 10_000, 2),
        "traded": round(traded),
        "rows": rows,
        # The first step without a profit. None if the period lost money already, or never did.
        "gone_at": first_loss or None,
    }


def _orders(trade: Trade, market: Market):
    """Units and price of every order in a trade: in, each halving, and out."""
    yield trade.units, trade.entry
    size = trade.units
    j = CURRENCIES.index(trade.currency)
    for day in trade.halvings:
        size /= 2
        yield size, market.price[market.dates.index(day), j]
    yield size, trade.exit
