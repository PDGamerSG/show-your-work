"""Does each risk rule earn its place? Switch one off at a time and trade the same votes again.

Every other rule stays on. A rule that never acted changes nothing, and we say so: these years
did not test it. We looked after the final result, so nothing here was used to choose a rule.
"""

from __future__ import annotations

from dataclasses import replace
from itertools import pairwise

import numpy as np

from showwork.audit import check_books
from showwork.engine import prepare, run
from showwork.metrics import largest_drawdown
from showwork.rules import with_changes
from showwork.study import Replay, find_pauses, total_return
from showwork.types import Gate, Order, Result

FAR = 1e6  # a line no balance, price or position can reach

# Each rule, and the settings that switch it off. The stop is different: see `without`.
SWITCHES: dict[str, dict[str, object]] = {
    "planned": {"sizing.planned_loss": FAR},
    "jump": {"sizing.stress_loss": FAR},
    "position": {"sizing.position_cap": FAR},
    "exposure": {"limits.gross": FAR, "limits.net_dollar": FAR},
    "stop": {},
    "cooling": {"limits.cooloff_days": 0},
    "daily": {"limits.daily_loss": FAR},
    "monthly": {"limits.monthly_loss": FAR},
    "half": {"limits.halve_drawdown": FAR},
    "pause": {"limits.flat_drawdown": FAR},
    "retire": {"limits.retire_drawdown": FAR},
}


def acted(result: Result, rules: dict) -> dict[str, int]:
    """How many times each rule changed or refused an order, closed a position or cut the size."""
    decisions = result.decisions
    gates = [d.gate for d in decisions]
    sizes = [d.size_limit for d in decisions if d.order == Order.OPEN]
    pauses = find_pauses(result, rules)
    halved = sum(pair == (1, 0.5) for pair in pairwise(result.size_factor.tolist()))
    return {
        "planned": sizes.count("planned loss"),
        "jump": sizes.count("stress loss"),
        "position": sizes.count("position cap"),
        "exposure": gates.count(Gate.CUT_TO_FIT) + gates.count(Gate.NO_ROOM),
        "stop": gates.count(Gate.STOP_LOSS),
        "cooling": gates.count(Gate.COOLING_OFF),
        "daily": gates.count(Gate.DAILY_LOSS),
        "monthly": gates.count(Gate.MONTHLY_LOSS),
        "half": halved,
        "pause": len(pauses["drawdown"]),
        "retire": len(pauses["retired"]),
    }


def without(replay: Replay, rules: dict, name: str) -> Result:
    """The same votes, prices and costs, with one rule switched off."""
    changed = with_changes(rules, **SWITCHES[name])
    prepared = prepare(replay.market, changed)
    if name == "stop":
        # The stop also sets the size. Move the stop out of reach and leave every size alone.
        far = [[FAR] * len(row) for row in prepared.distance]
        prepared = replace(prepared, distance=far)
    result = run(replay.market, replay.votes, changed, replay.start, replay.end, prepared=prepared)
    if name != "stop":
        check_books(replay.market, result, changed)
    return result


def outcome(result: Result) -> dict:
    # Each trade against the balance that its size was worked out from, the day before it opened.
    balance = dict(zip(result.dates[1:], result.equity[:-1].tolist(), strict=True))
    return {
        "total_return": round(total_return(result), 6),
        "largest_fall": round(largest_drawdown(result.dates, result.equity)[0], 6),
        "worst_trade": round(min(t.net_pnl / balance[t.opened] for t in result.trades), 6),
        "trades": len(result.trades),
    }


def rules_off(replay: Replay, rules: dict) -> dict:
    times = acted(replay.result, rules)
    rows = []
    for name in SWITCHES:
        result = without(replay, rules, name)
        same = np.array_equal(result.equity, replay.result.equity)
        if times[name] == 0 and not same:
            raise ValueError(
                f"The rule {name} never acted, but switching it off changed a balance."
            )
        rows.append({"rule": name, "acted": times[name], "same": same, **outcome(result)})
    return {"ours": outcome(replay.result), "rows": rows}
