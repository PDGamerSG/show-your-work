"""Is the result only the well-known currency factors, bought in simple form?

We build four plain baskets from our own market data and pay no costs in them:

- dollar: all nine currencies, in equal parts;
- carry: the three that pay the most interest, against the three that pay the least;
- momentum: the three that rose most in three months, against the three that rose least;
- value: the three cheapest after inflation, against the three dearest.

Each basket is chosen at the first fixing of a month and filled one fixing later, as our own
orders are. Then we ask how much of our monthly result a fixed mix of the four can explain,
and what is left. Low overlap is not proof of skill: luck does not look like a basket either.
"""

from __future__ import annotations

from itertools import groupby, pairwise

import numpy as np

from showwork.study import Replay
from showwork.types import CURRENCIES, Market

BASKETS = ("dollar", "carry", "momentum", "value")
QUARTER, YEAR = 63, 252  # fixings to look back for momentum
ANCHOR = 1260  # fixings in value's average, as in our own Value
SIDE = 3  # currencies on each side of a basket
LAGS = {"months": 6, "days": 10}  # how far back Newey-West errors look
A_YEAR = {"months": 12, "days": 252}


def currency_returns(market: Market) -> np.ndarray:
    """What one dollar in each currency made since the fixing before, above cash."""
    nights = np.array([(b - a).days for a, b in pairwise(market.dates)])[:, None]
    gap = (market.rate - market.usd_rate[:, None])[:-1]
    made = np.zeros_like(market.price)
    made[1:] = market.price[1:] / market.price[:-1] - 1 + gap * nights / 36_500
    return made


def _best_against_worst(score: np.ndarray) -> np.ndarray:
    """Shares of +1/3 and -1/3. Equal scores keep the order of CURRENCIES."""
    order = np.argsort(score, kind="stable")
    shares = np.zeros(len(CURRENCIES))
    shares[order[-SIDE:]] = 1 / SIDE
    shares[order[:SIDE]] = -1 / SIDE
    return shares


def basket_returns(market: Market, first: int, look_back: int = QUARTER) -> np.ndarray:
    """[fixing, basket] what each basket made, from fixing `first` to the end."""
    dates, real = market.dates, market.real_rate
    chosen = {}
    # Two fixings early: chosen at t, filled at t+1, earning at t+2.
    for t in range(first - 2, len(dates)):
        opens = (dates[t].year, dates[t].month) != (dates[t - 1].year, dates[t - 1].month)
        if chosen and not opens:
            chosen[t] = chosen[t - 1]
            continue
        chosen[t] = np.array(
            [
                np.full(len(CURRENCIES), 1 / len(CURRENCIES)),
                _best_against_worst(market.rate[t]),
                _best_against_worst(market.price[t] / market.price[t - look_back]),
                _best_against_worst(real[t - ANCHOR + 1 : t + 1].mean(axis=0) - real[t]),
            ]
        )
    made = currency_returns(market)
    return np.array([chosen[t - 2] @ made[t] for t in range(first, len(dates))])


def by_month(dates, daily: np.ndarray) -> np.ndarray:
    """Compound daily returns inside each calendar month."""
    months = groupby(range(len(dates)), key=lambda i: (dates[i].year, dates[i].month))
    return np.array([np.prod(1 + daily[list(rows)], axis=0) - 1 for _, rows in months])


def regress(ours: np.ndarray, baskets: np.ndarray, lags: int):
    """Least squares with a constant. Returns the weights, their errors and the share explained.

    The errors are Newey and West's: they allow for swings that change in size and for
    results that lean on the ones before them.
    """
    n = len(ours)
    table = np.column_stack([np.ones(n), baskets])
    weights = np.linalg.lstsq(table, ours, rcond=None)[0]
    left = ours - table @ weights
    pull = table * left[:, None]
    middle = pull.T @ pull
    for lag in range(1, lags + 1):
        across = pull[lag:].T @ pull[:-lag]
        middle += (1 - lag / (lags + 1)) * (across + across.T)
    outer = np.linalg.inv(table.T @ table)
    errors = np.sqrt(np.diag(outer @ middle @ outer) * n / (n - table.shape[1]))
    around = ours - ours.mean()
    return weights, errors, float(1 - left @ left / (around @ around))


def _answer(ours, baskets, step: str) -> dict:
    weights, errors, explained = regress(ours, baskets, LAGS[step])
    yearly, error = weights[0] * A_YEAR[step], errors[0] * A_YEAR[step]
    return {
        "explained": round(explained, 6),
        "left": round(float(yearly), 6),
        "low": round(float(yearly - 1.96 * error), 6),
        "high": round(float(yearly + 1.96 * error), 6),
        "t": round(float(yearly / error), 4),
    }


def holding(replay: Replay) -> dict:
    """How long trades were held, in fixings, and how much was bought and sold in a year."""
    result = replay.result
    row = {day: i for i, day in enumerate(result.dates)}
    held = [row[t.closed] - row[t.opened] for t in result.trades]
    price = replay.market.price[replay.market.dates.index(result.dates[0]) :]
    turned = 0.0
    for trade in result.trades:
        j, units = CURRENCIES.index(trade.currency), trade.units
        orders = [(trade.opened, units)]
        for day in trade.halvings:
            units /= 2
            orders.append((day, units))
        orders.append((trade.closed, units))
        turned += sum(size * price[row[day], j] / result.equity[row[day]] for day, size in orders)
    return {
        "middle": float(np.median(held)),
        "average": round(float(np.mean(held)), 2),
        "traded_a_year": round(float(turned) / (len(result.dates) / YEAR), 2),
    }


def known_factors(replay: Replay, rules: dict) -> dict:
    market, result = replay.market, replay.result
    first = market.dates.index(result.dates[0])
    if first < ANCHOR + 1 or market.dates[first:] != result.dates:
        raise RuntimeError("The baskets need five years of data before the first trading day")
    daily = basket_returns(market, first)
    ours, months = by_month(result.dates, result.returns), by_month(result.dates, daily)
    weights, errors, _ = regress(ours, months, LAGS["months"])
    slower = by_month(result.dates, basket_returns(market, first, YEAR))
    return {
        "months": len(ours),
        "ours": round(float(ours.mean() * A_YEAR["months"]), 6),
        **_answer(ours, months, "months"),
        "baskets": [
            {
                "name": name,
                "yearly": round(float(months[:, i].mean() * A_YEAR["months"]), 6),
                "weight": round(float(weights[i + 1]), 4),
                "t": round(float(weights[i + 1] / errors[i + 1]), 4),
            }
            for i, name in enumerate(BASKETS)
        ],
        "daily": _answer(result.returns, daily, "days"),
        "slower_momentum": _answer(ours, slower, "months"),
        "holding": holding(replay),
    }
