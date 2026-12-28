"""Textbook trading rules for nine currencies. Each gives -1 (sell), 0 (out) or 1 (buy).

Row t uses rows up to t only. The list and every number in it were fixed before any result was
seen. A rule that ranks the currencies looks again at the first fixing of a week or a month.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date

import numpy as np
from numpy.lib.stride_tricks import sliding_window_view

from showwork.types import Market

DAY, WEEK, MONTH = "daily", "weekly", "monthly"
MONTHS = {21: "1 month", 63: "3 months", 126: "6 months", 252: "12 months"}
TOPS = (1, 2, 3)

# Each has a name and the idea in one line.
FAMILIES = {
    "average": ("Price against its average", "Buy above the average price, sell below it."),
    "cross": ("Two averages crossing", "Buy when the short average is above the long one."),
    "breakout": ("New highs and lows", "Buy a new high, sell a new low."),
    "dips": ("Two-day dips", "Buy a short fall in a rising market, and the other way round."),
    "reversal": ("Recent losers", "Buy what fell most lately, sell what rose most."),
    "strong": ("Strongest against weakest", "Buy what rose most, sell what rose least."),
    "interest": ("High against low interest", "Buy the highest interest, sell the lowest."),
    "cheap": ("Cheapest against dearest", "Buy what is cheap after inflation, sell what is dear."),
    "dual": ("Strong and rising", "Buy the strongest if they rose, sell the weakest if they fell."),
    "mix": ("Equal mixes", "Each family has one vote, and the majority decides."),
    "learned": ("Learned rules", "A model learns from the past again every January."),
}

# Which families vote in each mix.
MIXES = {
    "Averages, crossings and new highs": ("average", "cross", "breakout"),
    "Strong and high interest": ("strong", "interest"),
    "Strong and cheap": ("strong", "cheap"),
    "High interest and cheap": ("interest", "cheap"),
    "Strong, high interest and cheap": ("strong", "interest", "cheap"),
    "Dips and recent losers": ("dips", "reversal"),
    "All nine families": tuple(name for name in FAMILIES if name not in ("mix", "learned")),
}


@dataclass(frozen=True)
class Rule:
    family: str
    name: str
    signal: np.ndarray  # int [T, N], each -1, 0 or 1


def trailing_mean(values: np.ndarray, window: int) -> np.ndarray:
    """The average of the last `window` rows, today included. A gap in them gives NaN."""
    result = np.full(values.shape, np.nan)
    if len(values) >= window:
        result[window - 1 :] = sliding_window_view(values, window, axis=0).mean(axis=-1)
    return result


def change(price: np.ndarray, back: int) -> np.ndarray:
    result = np.full(price.shape, np.nan)
    result[back:] = price[back:] / price[:-back] - 1
    return result


def looks(dates: Sequence[date], every: str) -> np.ndarray:
    """True on the fixings when a rule looks again. Only today and the day before are needed."""
    if every == DAY:
        return np.ones(len(dates), dtype=bool)
    unit = {
        WEEK: lambda day: tuple(day.isocalendar())[:2],
        MONTH: lambda day: (day.year, day.month),
    }[every]
    units = [unit(day) for day in dates]
    return np.array([i == 0 or units[i] != units[i - 1] for i in range(len(units))])


def held(signal: np.ndarray, look: np.ndarray) -> np.ndarray:
    """Keep what was decided at the last look."""
    last = np.maximum.accumulate(np.where(look, np.arange(len(look)), -1))
    return np.where(last[:, None] >= 0, signal[last], 0)


def side(gap: np.ndarray) -> np.ndarray:
    """1 above zero, -1 below, 0 at zero or when it is not known."""
    return np.nan_to_num(np.sign(gap)).astype(int)


def best_against_worst(score: np.ndarray, top: int) -> np.ndarray:
    """Buy the `top` highest and sell the `top` lowest. A tie across the border is left out."""
    known = np.isfinite(score)
    a, b = score[:, :, None], score[:, None, :]
    with np.errstate(invalid="ignore"):
        as_high = (b >= a).sum(axis=2) - 1  # others that are as high or higher
        as_low = (b <= a).sum(axis=2) - 1
    enough = known.sum(axis=1, keepdims=True) >= 2 * top
    use = known & enough
    return (use & (as_high < top)).astype(int) - (use & (as_low < top)).astype(int)


def breakout(price: np.ndarray, enter: int, leave: int) -> np.ndarray:
    """Buy at the highest price of `enter` fixings. Leave at the lowest of `leave`. Sells mirror."""

    def before(window, extreme):
        """The highest or lowest of the fixings before today."""
        result = np.full(price.shape, np.nan)
        result[window:] = extreme(sliding_window_view(price, window, axis=0)[:-1], axis=-1)
        return result

    high, low = before(enter, np.max), before(enter, np.min)
    near_high, near_low = before(leave, np.max), before(leave, np.min)
    signal = np.zeros(price.shape, dtype=int)
    now = np.zeros(price.shape[1], dtype=int)
    for t in range(len(price)):
        out = ((now > 0) & (price[t] <= near_low[t])) | ((now < 0) & (price[t] >= near_high[t]))
        now = np.where(out, 0, now)
        now = np.where(price[t] >= high[t], 1, np.where(price[t] <= low[t], -1, now))
        signal[t] = now
    return signal


def two_day_rsi(price: np.ndarray) -> np.ndarray:
    """From 0 to 100: how much of the latest movement was up. Half the weight is on today."""
    moves = np.diff(price, axis=0, prepend=price[:1])
    up = down = np.zeros(price.shape[1])
    result = np.full(price.shape, 50.0)
    for t, move in enumerate(moves):
        move = np.nan_to_num(move)
        up = (up + np.maximum(move, 0)) / 2
        down = (down + np.maximum(-move, 0)) / 2
        both = up + down
        result[t] = np.divide(100 * up, both, out=np.full_like(both, 50.0), where=both > 0)
    return result


def dips(price: np.ndarray, edge: float) -> np.ndarray:
    """Buy a dip above the 200-day average, and leave above the 5-day average. Sells mirror."""
    rsi, slow, fast = two_day_rsi(price), trailing_mean(price, 200), trailing_mean(price, 5)
    signal = np.zeros(price.shape, dtype=int)
    now = np.zeros(price.shape[1], dtype=int)
    for t in range(len(price)):
        out = ((now > 0) & (price[t] > fast[t])) | ((now < 0) & (price[t] < fast[t]))
        now = np.where(out, 0, now)
        buy = (now == 0) & (price[t] > slow[t]) & (rsi[t] < edge)
        sell = (now == 0) & (price[t] < slow[t]) & (rsi[t] > 100 - edge)
        now = np.where(buy, 1, np.where(sell, -1, now))
        signal[t] = now
    return signal


def interest_gap(market: Market, max_stale_days: int) -> np.ndarray:
    gap = market.rate - market.usd_rate[:, None]
    return np.where(market.rate_age <= max_stale_days, gap, np.nan)


def majority(signals: Sequence[np.ndarray]) -> np.ndarray:
    """The sign of the summed votes. A draw is 0."""
    return np.sign(np.sum(signals, axis=0)).astype(int)


def single_rules(market: Market, max_stale_days: int) -> list[Rule]:
    """The fixed variants, family by family."""
    price, dates = market.price, market.dates
    monthly, weekly = looks(dates, MONTH), looks(dates, WEEK)
    rules = []

    def add(family, name, signal):
        rules.append(Rule(family, name, signal))

    for days in (20, 50, 100, 150, 200, 250):
        signal = side(price - trailing_mean(price, days))
        add("average", f"{days}-day average, checked daily", signal)
        add("average", f"{days}-day average, checked monthly", held(signal, monthly))
    for short, long in ((5, 20), (10, 50), (20, 100), (50, 200)):
        signal = side(trailing_mean(price, short) - trailing_mean(price, long))
        add("cross", f"{short}-day and {long}-day averages", signal)
    for enter, leave in ((20, 10), (55, 20), (100, 50), (250, 125)):
        name = f"New high or low of {enter} days, leave at {leave}"
        add("breakout", name, breakout(price, enter, leave))
    for edge in (5, 10, 20):
        add("dips", f"Two-day dip below {edge}, 200-day filter", dips(price, edge))
    for back, look, words in ((5, weekly, "1 week"), (21, monthly, "1 month")):
        for top in TOPS:
            signal = held(best_against_worst(-change(price, back), top), look)
            add("reversal", f"Losers of {words}, {top} against {top}", signal)
    for back, words in MONTHS.items():
        for top in TOPS:
            signal = held(best_against_worst(change(price, back), top), monthly)
            add("strong", f"Strongest over {words}, {top} against {top}", signal)
    for top in TOPS:
        score = interest_gap(market, max_stale_days)
        signal = held(best_against_worst(score, top), monthly)
        add("interest", f"Highest interest, {top} against {top}", signal)
    for days, words in ((756, "3-year"), (1260, "5-year")):
        dear = market.real_rate - trailing_mean(market.real_rate, days)
        for top in TOPS:
            signal = held(best_against_worst(-dear, top), monthly)
            add("cheap", f"Cheapest against its {words} average, {top} against {top}", signal)
    for back in (63, 126, 252):
        rose = change(price, back)
        for top in TOPS:
            ranked = best_against_worst(rose, top)
            signal = held(np.where(ranked == side(rose), ranked, 0), monthly)
            add("dual", f"Strong and rising over {MONTHS[back]}, up to {top} each way", signal)
    return rules


def fixed_rules(market: Market, max_stale_days: int) -> list[Rule]:
    """Every fixed variant, then the mixes of whole families."""
    rules = single_rules(market, max_stale_days)
    votes = {
        family: majority([rule.signal for rule in rules if rule.family == family])
        for family in dict.fromkeys(rule.family for rule in rules)
    }
    mixes = [
        Rule("mix", name, majority([votes[family] for family in families]))
        for name, families in MIXES.items()
    ]
    return rules + mixes
