"""Apply the same two-fixing price move against the positions held on other dates."""

from datetime import date

import numpy as np

from showwork.concentration import held_books
from showwork.engine import run
from showwork.rules import with_changes
from showwork.study import Replay, replay_period
from showwork.types import CURRENCIES, Result

# Start before the move. In autumn 2008 we chose the largest Australian dollar fall.
EVENTS = (
    ("Bank crisis", "AUD", date(2008, 10, 22)),
    ("Swiss franc", "CHF", date(2015, 1, 14)),
    ("Pound vote", "GBP", date(2016, 6, 23)),
    ("Covid", "NOK", date(2020, 3, 17)),
    ("Yen", "JPY", date(2022, 11, 9)),
)


def positions(weights: np.ndarray) -> dict:
    return {c: float(w) for c, w in zip(CURRENCIES, weights, strict=True) if w}


def other_days(dates, books, move, start, threshold) -> dict:
    """Keep each day's units fixed. Count empty days too, but skip the actual start."""
    rows = [i for i, day in enumerate(dates) if day != start]
    # A 20% holding times a 10% fall is exactly 2%, never more.
    changes = np.round(books[rows] @ move, 14)
    worst = rows[int(np.argmin(changes))]
    return {
        "days": len(rows),
        "middle": float(np.median(changes)),
        "worst": float(changes.min()),
        "worst_date": dates[worst].isoformat(),
        "worst_positions": positions(books[worst]),
        "over": float(np.mean(changes < -threshold)),
    }


def replays(replay: Replay, rules: dict) -> dict[str, tuple[Result, np.ndarray]]:
    # Infinite room for a jump leaves the other size checks in place.
    off = with_changes(rules, **{"sizing.stress_loss": float("inf")})
    without = run(replay.market, replay.votes, off, replay.start, replay.end)
    return {
        "on": (replay.result, held_books(replay.market, replay.result)[0]),
        "off": (without, held_books(replay.market, without)[0]),
    }


def crashes(replay: Replay, rules: dict) -> dict:
    """The real dates always use their own period. Only the other days change."""
    other = replay_period(rules, "final" if replay.period == "development" else "development")
    runs = {r.period: replays(r, rules) for r in (replay, other)}
    threshold = rules["sizing"]["stress_loss"]
    events = []
    for name, currency, start in EVENTS:
        source = replay if start in replay.result.dates else other
        market = source.market
        t = market.dates.index(start)
        move = market.price[t + 2] / market.price[t] - 1
        event = {
            "name": name,
            "currency": currency,
            "period": source.period,
            "start": start.isoformat(),
            "end": market.dates[t + 2].isoformat(),
            "moves": dict(zip(CURRENCIES, move.tolist(), strict=True)),
        }
        for mode in ("on", "off"):
            actual, held = runs[source.period][mode]
            i = actual.dates.index(start)
            result, books = runs[replay.period][mode]
            event[mode] = {
                "held": positions(held[i]),
                "actual": float(actual.equity[i + 2] / actual.equity[i] - 1),
                **other_days(result.dates, books, move, start, threshold),
            }
        events.append(event)
    return {
        "threshold": threshold,
        "franc_jump": rules["sizing"]["stress_gap"]["CHF"],
        "events": events,
    }
