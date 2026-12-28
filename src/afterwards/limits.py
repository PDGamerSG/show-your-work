"""Compare order sizes, positions after fills and balance falls with their limits."""

import numpy as np

from showwork.concentration import held_books
from showwork.explain import NAMES
from showwork.metrics import drawdown
from showwork.risk import Ladder
from showwork.study import Replay, same_month
from showwork.types import Order, Result


def falls(result: Result, limits: dict) -> tuple[np.ndarray, np.ndarray]:
    """The month starts at the previous close. The working peak resets after a pause."""
    dates, equity = result.dates, result.equity
    base = equity[0]
    ladder = Ladder(base, base)
    monthly = np.zeros(len(dates))
    working = np.zeros(len(dates))
    for i, day in enumerate(dates):
        if i and not same_month(day, dates[i - 1]):
            base = equity[i - 1]
        monthly[i] = 1 - equity[i] / base
        ladder.step(i, equity[i], limits)
        working[i] = 1 - equity[i] / ladder.peak
    return monthly, working


def peak(name, limit, dates, values, note="") -> dict:
    # A calculation like size times stop distance can miss the limit by a rounding bit.
    values = np.round(values, 14)
    i = int(np.argmax(values))
    value = float(values[i])
    return {
        "name": name,
        "limit": limit,
        "peak": value,
        "date": dates[i].isoformat(),
        "used": value / limit,
        "note": note if value > limit else "",
    }


def dollar_note(result: Result, net: np.ndarray, limit: float) -> str:
    """Was the peak already over the line at the previous fixing's prices?"""
    i = int(np.argmax(net))
    if net[i] <= limit:
        return ""
    decisions = [d for d in result.decisions if d.day == result.dates[i - 1]]
    planned = abs(sum(d.weight for d in decisions))
    closed = [NAMES[d.currency] for d in decisions if d.order == Order.CLOSE]
    if net[i - 1] <= limit < planned and closed:
        return (
            f"Closing the {', '.join(closed)} position took net dollars "
            f"from {net[i - 1]:.1%} to {net[i]:.1%} of the balance."
        )
    return "Price changes took net dollars above the limit."


def limits(replay: Replay, rules: dict) -> dict:
    result = replay.result
    dates = result.dates
    sizing, caps = rules["sizing"], rules["limits"]
    orders = [d for d in result.decisions if d.order == Order.OPEN]
    order_days = [d.day for d in orders]
    books, _ = held_books(replay.market, result)
    net = np.abs(books.sum(axis=1))
    monthly, working = falls(result, caps)

    rows = []
    if orders:
        for name, key, values in (
            ("One new position", "position_cap", [abs(d.weight) for d in orders]),
            ("Planned loss at the stop", "planned_loss", [d.planned_loss for d in orders]),
            ("Loss in the assumed jump", "stress_loss", [d.stress_loss for d in orders]),
        ):
            rows.append(peak(name, sizing[key], order_days, values))

    for name, key, values, note in (
        (
            "All positions",
            "gross",
            result.gross,
            "Prices changed between the order and the next fixing.",
        ),
        ("Net dollars", "net_dollar", net, dollar_note(result, net, caps["net_dollar"])),
        (
            "Loss in a day",
            "daily_loss",
            -result.returns,
            "The daily loss ruled out new positions at the next fixing.",
        ),
        (
            "Loss this month",
            "monthly_loss",
            monthly,
            "The monthly loss ruled out new positions until the next month.",
        ),
        (
            "Fall to half size",
            "halve_drawdown",
            working,
            "The fall from the peak triggered half size.",
        ),
        ("Fall to a pause", "flat_drawdown", working, "The fall from the peak triggered a pause."),
        (
            "Fall to a full stop",
            "retire_drawdown",
            -drawdown(result.equity),
            "The fall from the highest balance ended trading.",
        ),
    ):
        rows.append(peak(name, caps[key], dates, values, note))
    return {"rows": rows}
