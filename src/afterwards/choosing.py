"""Did it choose the right currencies, or only the right side of the dollar?

Every trade is a currency against the dollar. We split each day's profit in two:

- the dollar part: the same net amount, spread evenly over all nine currencies;
- the choosing part: what is left, from holding these currencies and not the others.

Then a second way, which shares no arithmetic with the first: keep every trade's dates, side and
dollars, and draw its currency from a hat.
"""

from __future__ import annotations

from itertools import pairwise

import numpy as np

from showwork.concentration import held_books
from showwork.evidence import block_bootstrap
from showwork.study import Replay
from showwork.types import CURRENCIES, Market


def _days(market: Market) -> np.ndarray:
    return np.array([(b - a).days for a, b in pairwise(market.dates)])


def daily_split(replay: Replay) -> tuple[np.ndarray, np.ndarray]:
    """Dollars made each day by the dollar part and by the choosing part, before any charge."""
    market, result = replay.market, replay.result
    first = market.dates.index(result.dates[0])
    span = slice(first, first + len(result.dates))
    price = market.price[span]
    gap = (market.rate - market.usd_rate[:, None])[span][:-1]
    nights = _days(market)[first : first + len(price) - 1, None]
    earned = np.diff(price, axis=0) / price[:-1] + gap * nights / 36_500

    books, _ = held_books(market, result)
    held = (books * result.equity[:, None])[:-1]  # dollars in each currency overnight
    whole = np.where(held != 0, held * earned, 0).sum(axis=1)
    dollar = held.sum(axis=1) * earned.mean(axis=1)
    return dollar, whole - dollar


def each_currency(replay: Replay) -> np.ndarray:
    """[trade, currency] what each trade would have made, before charges, in each currency."""
    market = replay.market
    row = {day: i for i, day in enumerate(market.dates)}
    days = _days(market)
    price, gap = market.price, market.rate - market.usd_rate[:, None]
    table = np.zeros((len(replay.result.trades), len(CURRENCIES)))
    for i, trade in enumerate(replay.result.trades):
        size = 1.0
        for start, end in pairwise((trade.opened, *trade.halvings, trade.closed)):
            a, b = row[start], row[end]
            interest = (price[a:b] * gap[a:b] * days[a:b, None] / 36_500).sum(axis=0)
            table[i] += size * (price[b] - price[a] + interest) / price[row[trade.opened]]
            size /= 2
        table[i] *= trade.side * trade.units * trade.entry
    return table


def choosing(replay: Replay, rules: dict) -> dict:
    result, settings = replay.result, rules["evidence"]
    dollar, chosen = daily_split(replay)
    low, high, *_ = block_bootstrap(np.column_stack([dollar, chosen]), rules)
    n = len(dollar)

    table = each_currency(replay)
    own = [CURRENCIES.index(t.currency) for t in result.trades]
    trades = np.arange(len(own))
    ours = table[trades, own].sum()
    if abs(ours - (dollar.sum() + chosen.sum())) > 0.01 * len(own):
        raise RuntimeError("The two ways of adding up the profit do not agree")
    draws = np.random.default_rng(settings["seed"]).integers(
        len(CURRENCIES), size=(settings["bootstrap_draws"], len(own))
    )
    tries = np.array([table[trades, draw].sum() for draw in draws])

    def part(values: np.ndarray, i: int) -> dict:
        return {
            "total": round(float(values.sum()), 2),
            "low": round(float(low[i] * n), 2),
            "high": round(float(high[i] * n), 2),
        }

    net = float(result.equity[-1] - result.equity[0] + result.costs[0])
    return {
        "dollar": part(dollar, 0),
        "choosing": part(chosen, 1),
        "charges": round(float(ours) - net, 2),
        "net": round(net, 2),
        "hat": {
            "tries": len(tries),
            "middle": round(float(np.median(tries)), 2),
            "as_good": int(np.count_nonzero(tries >= ours)),
        },
    }
