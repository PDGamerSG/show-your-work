"""Bigger bets, same loss limits. Does each limit fire, and does it hold?

With our own bets, the pause at 12% and the stop for good at 20% never fired. Here every size
and exposure limit is multiplied, every loss limit stays as published, and the same votes are
traded again. A system with bigger bets is not our system. This tests the limits only.
"""

from __future__ import annotations

from collections.abc import Sequence
from datetime import date
from itertools import groupby, pairwise

import numpy as np

from afterwards.limits import falls
from showwork.audit import check_books
from showwork.engine import prepare, run
from showwork.metrics import drawdown, largest_drawdown
from showwork.rules import with_changes
from showwork.study import Replay, check_limits, find_pauses, total_return
from showwork.types import Result

BET_SIZES = (1, 2, 3, 4, 8)
SIZE_RULES = (
    "sizing.planned_loss",
    "sizing.stress_loss",
    "sizing.position_cap",
    "limits.gross",
    "limits.net_dollar",
)


def bigger(rules: dict, times: int) -> dict:
    """Multiply how much may be held. No loss limit changes."""
    changes = {}
    for name in SIZE_RULES:
        section, key = name.split(".")
        changes[name] = rules[section][key] * times
    return with_changes(rules, **changes)


def deepest_each_month(dates: Sequence[date], equity: np.ndarray) -> list[float]:
    """The lowest point of each month, as a share below the highest balance so far."""
    fall = drawdown(equity)
    months = groupby(range(len(dates)), key=lambda row: (dates[row].year, dates[row].month))
    return [round(float(fall[list(rows)].min()), 5) for _, rows in months]


def fired(result: Result, rules: dict) -> list[dict]:
    """The days on which each loss limit went from quiet to active, and how far the fall got."""
    dates, equity, size = result.dates, result.equity, result.size_factor
    row = {day: i for i, day in enumerate(dates)}
    paused = find_pauses(result, rules)

    def first_days(days: set[date]) -> list[int]:
        return [
            row[day] for day in sorted(days) if row[day] == 0 or dates[row[day] - 1] not in days
        ]

    halved = [i for i, (old, new) in enumerate(pairwise(size), 1) if (old, new) == (1, 0.5)]
    _, working = falls(result, rules["limits"])
    pauses, stops = first_days(paused["drawdown"]), first_days(paused["retired"])
    # The highest balance each fall is measured from. Everything is sold at the next fixing.
    pause_peaks = [equity[i] / (1 - working[i]) for i in pauses]
    stop_peaks = [equity[: i + 1].max() for i in stops]

    def lowest(rows: list[int], peaks: list[float]) -> list[float]:
        return [
            round(float(1 - min(equity[i], equity[i + 1]) / peak), 5)
            for i, peak in zip(rows, peaks, strict=True)
        ]

    found = (
        ("daily", "daily_loss", sorted(row[day] for day in paused["daily"]), []),
        ("monthly", "monthly_loss", first_days(paused["monthly"]), []),
        ("half", "halve_drawdown", halved, []),
        ("pause", "flat_drawdown", pauses, lowest(pauses, pause_peaks)),
        ("stop", "retire_drawdown", stops, lowest(stops, stop_peaks)),
    )
    return [
        {
            "limit": name,
            "line": rules["limits"][key],
            "dates": [dates[i].isoformat() for i in rows],
            "reached": reached,
        }
        for name, key, rows, reached in found
    ]


def outcome(result: Result) -> dict:
    return {
        "total_return": round(total_return(result), 6),
        "largest_fall": round(largest_drawdown(result.dates, result.equity)[0], 6),
        "path": deepest_each_month(result.dates, result.equity),
    }


def one_size(replay: Replay, rules: dict, times: int) -> dict:
    market, votes, start, end = replay.market, replay.votes, replay.start, replay.end
    changed = bigger(rules, times)
    prepared = prepare(market, changed)
    on = run(market, votes, changed, start, end, keep_decisions=True, prepared=prepared)
    off = run(market, votes, changed, start, end, account_limits=False, prepared=prepared)
    if times == 1 and not np.array_equal(on.equity, replay.result.equity):
        raise ValueError("The balances with our own bets changed.")
    for result in (on, off):
        check_books(market, result, changed)
    check_limits(on, changed)  # stops if anything was opened while a limit was active
    return {
        "times": times,
        "with": outcome(on),
        "without": outcome(off),
        "fired": fired(on, changed),
    }


def fire_drill(replay: Replay, rules: dict) -> dict:
    months = dict.fromkeys(day.strftime("%Y-%m") for day in replay.result.dates)
    return {
        "months": list(months),
        "sizes": [one_size(replay, rules, times) for times in BET_SIZES],
    }
