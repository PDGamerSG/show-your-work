"""Five votes at each fixing. Unavailable readings are NaN and cast no vote."""

import numpy as np
from numpy.lib.stride_tricks import sliding_window_view

from showwork.types import CURRENCIES, Market, Votes


def _mean(values, window):
    """Trailing mean, including today. Any missing value breaks the window."""
    result = np.full(values.shape, np.nan)
    if len(values) >= window:
        windows = sliding_window_view(values, window, axis=0)
        result[window - 1 :] = windows.mean(axis=-1)
    return result


def _trend(market, rules):
    """The reading is the signed number of periods on the winning side."""
    lookbacks = rules["trend"]["lookbacks"]
    price = market.price
    up = np.zeros(price.shape, dtype=int)
    down = np.zeros_like(up)
    complete = np.isfinite(price)
    for k in lookbacks:
        complete[:k] = False
        complete[k:] &= np.isfinite(price[:-k])
        up[k:] += price[k:] > price[:-k]
        down[k:] += price[k:] < price[:-k]
    half = len(lookbacks) / 2
    vote = np.where(complete & (up > half), 1, 0) - np.where(complete & (down > half), 1, 0)
    return vote, np.where(complete, vote * np.maximum(up, down), np.nan)


def _above(values, cutoff):
    # Ignore rounding noise at a strict boundary, such as 1.10 - 0.60 = 0.5000000000000001.
    return values - cutoff > np.finfo(float).eps


def _carry(market, rules):
    gap = market.rate - market.usd_rate[:, None]
    fresh = market.rate_age <= rules["decision"]["max_stale_days"]
    reading = np.where(fresh, gap, np.nan)
    limit = rules["carry"]["min_gap_pct"]
    return np.where(_above(reading, limit), 1, np.where(_above(-reading, limit), -1, 0)), reading


def _value(market, rules):
    real = market.real_rate
    gap = real - _mean(real, rules["value"]["window"])
    limit = rules["value"]["min_gap"]
    return np.where(_above(-gap, limit), 1, np.where(_above(gap, limit), -1, 0)), gap


def _storm(market, rules, carry):
    settings = rules["storm"]
    moves = np.abs(np.diff(np.log(market.price), axis=0)).mean(axis=1)
    short = _mean(moves, settings["short_window"])
    long = _mean(moves, settings["long_window"])
    ratio = np.full(len(market.dates), np.nan)
    np.divide(short, long, out=ratio[1:], where=long > 0)
    reading = np.broadcast_to(ratio[:, None], market.price.shape)
    return np.where(_above(reading, settings["ratio"]), -carry, 0), reading


def _crowd(market, rules):
    fresh = market.crowd_age <= rules["decision"]["max_stale_days"]
    change = market.crowd_change
    valid = fresh & np.isfinite(market.crowd) & np.isfinite(change)
    for j, code in enumerate(CURRENCIES[: valid.shape[1]]):
        if code in ("SEK", "NOK"):
            valid[:, j] = False
    rank = np.where(valid, market.crowd_history, np.nan)
    extreme = rules["crowd"]["extreme_pct"]
    buy = _above(1 - rank, extreme) & (change > 0)
    sell = _above(rank, extreme) & (change < 0)
    return np.where(buy, 1, np.where(sell, -1, 0)), rank


def cast_votes(market: Market, rules: dict) -> Votes:
    carry = _carry(market, rules)
    results = (
        _trend(market, rules),
        carry,
        _value(market, rules),
        _storm(market, rules, carry[0]),
        _crowd(market, rules),
    )
    votes, readings = zip(*results, strict=True)
    return Votes(np.stack(votes, axis=-1, dtype=np.int8), np.stack(readings, axis=-1))
