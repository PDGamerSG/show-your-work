"""How long would you have waited? For each day you could have started, the days until you
were ahead for good: above the balance of that day, and never back to it before the test ended.

Only someone who knows the end can say "for good", so this looks back. It predicts nothing.
"""

from __future__ import annotations

from collections.abc import Sequence
from datetime import date

import numpy as np

from showwork.metrics import drawdown
from showwork.study import Replay


def ahead_for_good(equity: np.ndarray, start: int) -> int | None:
    """The row on which the balance has passed its start and stays above it. None if never."""
    not_ahead = np.flatnonzero(equity[start:] <= equity[start])
    first = start + int(not_ahead[-1]) + 1  # the day after the last day that was not ahead
    return first if first < len(equity) else None


def one_start(dates: Sequence[date], equity: np.ndarray, start: int) -> dict:
    """What someone who joined on this day would have seen."""
    ahead = ahead_for_good(equity, start)
    until = len(equity) - 1 if ahead is None else ahead
    on_the_way = equity[start : until + 1]
    lowest = start + int(np.argmin(on_the_way))
    return {
        "date": dates[start].isoformat(),
        "balance": round(float(equity[start]), 2),
        "ahead": None if ahead is None else dates[ahead].isoformat(),
        "days": None if ahead is None else (dates[ahead] - dates[start]).days,
        "deepest": round(float(equity[lowest] / equity[start] - 1.0), 5),
        "deepest_date": dates[lowest].isoformat(),
    }


def longest_below_high(dates: Sequence[date], equity: np.ndarray) -> dict | None:
    """The longest time from one highest balance until it was reached again, or the end."""
    longest = None
    high = 0
    last = len(equity) - 1
    for row in range(1, len(equity)):
        back = bool(equity[row] >= equity[high])
        fell = row - high > 1 or not back
        if fell and (back or row == last):
            days = (dates[row] - dates[high]).days
            if longest is None or days > longest["days"]:
                longest = {
                    "from": dates[high].isoformat(),
                    "to": dates[row].isoformat(),
                    "days": days,
                    "recovered": back,
                }
        if back:
            high = row
    return longest


def middle_wait(waits: Sequence[int | None]) -> int | None:
    """The middle wait, or the lower of the two middle ones. "Never" is the longest of all."""
    ranked = sorted(waits, key=lambda days: float("inf") if days is None else days)
    return ranked[(len(ranked) - 1) // 2]


def month_starts(dates: Sequence[date]) -> list[int]:
    """The first fixing of each month, without the last day, which has nothing after it."""
    months = [(day.year, day.month) for day in dates]
    return [row for row in range(len(dates) - 1) if row == 0 or months[row] != months[row - 1]]


def waits(dates: Sequence[date], equity: np.ndarray) -> dict:
    every = [one_start(dates, equity, row) for row in range(len(dates) - 1)]
    days = [start["days"] for start in every]
    return {
        "end": dates[-1].isoformat(),
        "end_balance": round(float(equity[-1]), 2),
        "start_days": len(every),
        "never": days.count(None),
        "middle_days": middle_wait(days),
        "days_below_high": round(float(np.mean(drawdown(equity) < 0)), 4),
        "longest_below_high": longest_below_high(dates, equity),
        "starts": [every[row] for row in month_starts(dates)],
    }


def waiting(replay: Replay, rules: dict) -> dict:
    return waits(replay.result.dates, replay.result.equity)
