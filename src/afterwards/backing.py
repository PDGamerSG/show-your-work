"""Who made the trades: how often each factor voted for a trade on the day it was decided."""

from __future__ import annotations

from collections.abc import Iterable

from showwork.study import Replay
from showwork.types import FACTORS, Decision, Order, Result


class NoMatch(ValueError):
    """The trades and the decisions that opened them do not pair up."""


def opening_decisions(result: Result) -> list[Decision]:
    """The decision behind each trade. An order is always filled at the next fixing."""
    filled_on = dict(zip(result.dates[:-1], result.dates[1:], strict=True))
    opened = {
        (filled_on[d.day], d.currency, 1 if d.weight > 0 else -1): d
        for d in result.decisions
        if d.order == Order.OPEN
    }
    trades = {(trade.opened, trade.currency, trade.side) for trade in result.trades}
    if opened.keys() != trades or len(trades) != len(result.trades):
        raise NoMatch(f"{len(opened)} opening orders do not match {len(result.trades)} trades")
    return list(opened.values())


def count_backers(decisions: Iterable[Decision], enter_votes: int) -> dict:
    """Count each factor's votes over the opened trades. A vote is +1, -1 or 0 (no view)."""
    decisions = list(decisions)
    rows = {
        name: dict(factor=name, had_view=0, backed=0, needed=0, against=0, with_one_other=0)
        for name in FACTORS
    }
    for decision in decisions:
        side = 1 if decision.weight > 0 else -1
        lead = side * decision.net_votes  # votes for the trade minus votes against it
        votes_for = decision.votes.count(side)
        for name, vote in zip(FACTORS, decision.votes, strict=True):
            backed = vote == side
            rows[name]["had_view"] += vote != 0
            rows[name]["backed"] += backed
            rows[name]["needed"] += backed and lead - 1 < enter_votes
            rows[name]["against"] += vote == -side
            rows[name]["with_one_other"] += backed and votes_for == 2
    return {"trades": len(decisions), "enter_votes": enter_votes, "rows": list(rows.values())}


def backers(replay: Replay, rules: dict) -> dict:
    return count_backers(opening_decisions(replay.result), rules["decision"]["enter_votes"])
