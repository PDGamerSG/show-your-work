"""The largest euro order that was filled, for a visitor to send into the page's order book."""

from __future__ import annotations

from showwork.study import Replay
from showwork.types import Trade


def _dollars(trade: Trade) -> float:
    return trade.units * trade.entry


def real_order(replay: Replay, rules: dict) -> dict:
    """Only the order that opened the position. Its closing order was charged separately."""
    trades = replay.result.trades
    order = max((t for t in trades if t.currency == "EUR"), key=_dollars)
    costs = rules["costs"]
    early = order.opened <= costs["early_until"]
    basis_points = costs["one_way_bp"]["EUR"] * (costs["early_multiplier"] if early else 1)
    return {
        "filled": order.opened.isoformat(),
        "side": "BUY" if order.side > 0 else "SELL",
        "euros": round(order.units, 2),
        "price": order.entry,
        "dollars": round(_dollars(order), 2),
        "charge_bp": basis_points,
        "charge": round(_dollars(order) * basis_points / 10_000, 2),
        "largest_any": round(max(map(_dollars, trades)), 2),
    }
