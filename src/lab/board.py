"""The overview of the dashboard: every day of both periods, as it stood after that day's fixing.

Row t of every column uses fixing t and earlier. A position lists its days from the fixing that
filled it to the one before it closed. Its closing day and final profit are in the file too, and
the page shows them only once that day has come.

Units: `moves` and `stop` are hundredths of a percent, `held`, `wanted` and `size` are thousandths
of a percent of the balance, `gain` is dollars.
"""

from __future__ import annotations

import numpy as np

from lab import PERIODS
from showwork.engine import STARTING_EQUITY, Prepared, prepare
from showwork.study import Replay, find_pauses, replay_period
from showwork.types import CURRENCIES, Decision, Gate, Order, Result, Trade

SIGNS = {1: "+", -1: "-", 0: "0"}
PAUSED = (Gate.MISSING_PRICE, Gate.RETIRED, Gate.DRAWDOWN_PAUSE, Gate.MONTHLY_LOSS, Gate.DAILY_LOSS)
REFUSED = (*PAUSED, Gate.COOLING_OFF, Gate.NO_ROOM)
# What closes a position when its votes still agree with it.
FORCED = {Gate.STOP_LOSS: "stop", Gate.DRAWDOWN_PAUSE: "drawdown", Gate.RETIRED: "retired"}


def whole(values, scale: float = 1) -> list[int]:
    return [round(float(value) * scale) for value in values]


def position(trade: Trade, first: int, row: dict, data: Prepared, equity: np.ndarray) -> dict:
    """One trade day by day: its share of the balance, its gain so far and the way to its stop.

    The gain counts price moves, interest and every cost paid so far. The closing cost comes on
    the closing day, so it is not in it. `first` is the market's row of the period's first day.
    """
    j, side = CURRENCIES.index(trade.currency), trade.side
    start, end = row[trade.opened], row[trade.closed]
    halved = {row[day] for day in trade.halvings}
    carry = data.long_carry if side > 0 else data.short_carry
    distance = trade.planned_loss / (trade.units * trade.entry)
    stop = trade.entry * (1 - side * distance)
    units, gain = trade.units, -trade.units * data.fee[first + start][j]
    held, gains, room = [], [], []
    for i in range(start, end):
        t = first + i
        if i > start:
            gain += units * (side * data.change[t - 1][j] + carry[t - 1][j])
        if i in halved:
            units /= 2
            gain -= units * data.fee[t][j]
        price = data.price[t][j]
        held.append(side * units * price / equity[i])
        gains.append(gain)
        room.append(side * (price - stop) / price)
    return {
        "currency": trade.currency,
        "side": side,
        "opened": start,
        "closed": end,
        "reason": trade.exit_reason,
        # One trade made less than a cent. It still counts as a win, so it keeps its sign.
        "net": round(trade.net_pnl, 2) or round(trade.net_pnl, 6),
        "held": whole(held, 1e5),
        "gain": whole(gains),
        "stop": whole(room, 1e4),
    }


def orders_of(decision: Decision, holding: int, wanted: float) -> list[dict]:
    """What waits for the next fixing in one currency. `holding` is the side held now, or 0.

    A vote that turns round closes one position and asks for another, so one decision can
    hold two orders. A refused order is listed with the rule that refused it.
    """
    order, gate, found = decision.order, decision.gate, []
    if holding and order in (Order.CLOSE, Order.OPEN):
        reason = FORCED.get(gate, "votes") if order == Order.CLOSE else "votes"
        found.append({"kind": "close", "side": holding, "why": reason})
    if order == Order.RESIZE:
        found.append({"kind": "halve", "side": holding, "why": "half size"})
    if order == Order.OPEN:
        why = "cut" if gate == Gate.CUT_TO_FIT else ""
        side = 1 if decision.weight > 0 else -1
        found.append({"kind": "open", "side": side, "why": why, "size": abs(decision.weight)})
    # A pause that closes a position shows its name too, and there it refuses nothing.
    elif gate in REFUSED and not (order == Order.CLOSE and gate in FORCED):
        side = 1 if decision.net_votes > 0 else -1
        found.append({"kind": "refused", "side": side, "why": str(gate)})
    return [
        entry
        if entry["kind"] in ("close", "halve")
        else {**entry, "wanted": wanted, "size": entry.get("size", 0.0)}
        for entry in found
    ]


def limit_events(result: Result, rules: dict) -> list[list]:
    """The day each account limit started or ended. The pauses are found again from the balances."""
    pauses = find_pauses(result, rules)
    events, before = [], "full"
    for i, day in enumerate(result.dates[:-1]):
        if day in pauses["retired"]:
            step = "stopped"
        elif day in pauses["drawdown"]:
            step = "paused"
        else:
            step = "full" if result.size_factor[i] == 1 else "half"
        if step != before:
            events.append([i, step])
            before = step
        if day in pauses["daily"]:
            events.append([i, "daily"])
        if day in pauses["monthly"] and (i == 0 or result.dates[i - 1] not in pauses["monthly"]):
            events.append([i, "monthly"])
    return events


def fullest(gross: np.ndarray, held: np.ndarray) -> int:
    """The day to open on: most positions, then most money in them, then the first such day."""
    counts = (held != 0).sum(axis=1)
    best = np.flatnonzero(counts == counts.max())
    return int(best[np.argmax(np.round(gross[best], 5))])


def balances_again(positions: list[dict], days: int) -> np.ndarray:
    """A second set of books: the start, plus every finished trade, plus every open gain."""
    balance = np.full(days, STARTING_EQUITY)
    for entry in positions:
        balance[entry["opened"] : entry["closed"]] += entry["gain"]
        balance[entry["closed"] :] += entry["net"]
    return balance


def period_board(replay: Replay, rules: dict) -> dict:
    market, result = replay.market, replay.result
    days, first = len(result.dates), market.dates.index(result.dates[0])
    row = {day: i for i, day in enumerate(result.dates)}
    data = prepare(market, rules)
    positions = [position(trade, first, row, data, result.equity) for trade in result.trades]

    held = np.zeros((days, len(CURRENCIES)))
    for entry in positions:
        rows = slice(entry["opened"], entry["closed"])
        held[rows, CURRENCIES.index(entry["currency"])] = entry["held"]

    orders = []
    for decision in result.decisions:
        i, j = row[decision.day], CURRENCIES.index(decision.currency)
        wanted = data.sizes[first + i][j][0] * float(result.size_factor[i])
        for order in orders_of(decision, int(np.sign(held[i, j])), wanted):
            sizes = [round(order[key] * 1e5) for key in ("wanted", "size") if key in order]
            orders.append([i, j, order["kind"], order["side"], order["why"], *sizes])

    price = market.price[first - 1 : first + days]
    votes = replay.votes.vote[first : first + days - 1]  # no decision is written on the last day
    board = {
        "dates": [day.isoformat() for day in result.dates],
        "balance": whole(result.equity),
        "costs": [round(float(cost), 2) for cost in result.costs],
        "moves": [whole(column, 1e4) for column in (price[1:] / price[:-1] - 1).T],
        "votes": [
            ["".join(SIGNS[int(vote)] for vote in factor) for factor in currency.T]
            for currency in votes.transpose(1, 0, 2)
        ],
        "positions": positions,
        "orders": orders,
        "events": limit_events(result, rules),
        "open_on": fullest(result.gross, held),
    }
    apart = np.abs(balances_again(positions, days) - result.equity).max()
    if apart > len(CURRENCIES):  # every open gain is rounded to a dollar
        raise RuntimeError(f"The two books of the {replay.period} board are ${apart:,.0f} apart")
    return board


def page(rules: dict) -> dict:
    limits, sizing = rules["limits"], rules["sizing"]
    return {
        "currencies": list(CURRENCIES),
        "limits": {
            "gross": limits["gross"],
            "net_dollar": limits["net_dollar"],
            "position": sizing["position_cap"],
            "daily": limits["daily_loss"],
            "monthly": limits["monthly_loss"],
            "half": limits["halve_drawdown"],
            "pause": limits["flat_drawdown"],
            "stop": limits["retire_drawdown"],
        },
        "target": rules["target"]["monthly"],
        **{period: period_board(replay_period(rules, period), rules) for period in PERIODS},
    }
