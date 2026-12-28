"""Every trade of the published system, with its bill, its votes and its reason.

Nothing is traded again in a new way. The trades come from the frozen engine, in the order in which
they closed. Traders call such a list a blotter.

Money is in dollars and cents. The engine keeps more digits than that, so three rounded parts can
miss the rounded net by a cent. The price part takes that cent, and every bill then adds up.
"""

from __future__ import annotations

import numpy as np

from afterwards.backing import opening_decisions
from lab import PERIODS
from showwork.explain import sentence
from showwork.study import Replay, replay_period
from showwork.types import CURRENCIES, FACTORS, Trade


def bill(trade: Trade) -> dict[str, float]:
    """Price gain plus interest less costs is the net, to the cent."""
    interest, costs, net = (
        round(value * 100) for value in (trade.carry_pnl, trade.costs, trade.net_pnl)
    )
    price = net - interest + costs
    return {
        "price": price / 100,
        "interest": interest / 100,
        "costs": costs / 100,
        "net": net / 100,
    }


def best_and_worst(trade: Trade, prices: np.ndarray) -> tuple[float, float]:
    """The furthest the price went for and against the trade, in multiples of the planned loss.

    `prices` are the daily prices from the opening to the closing, both included. A price inside
    the day can have gone further. Interest and costs are left out. So is a halving: this follows
    the price and not the money.
    """
    planned = trade.planned_loss / trade.units  # the planned loss for one unit
    gains = trade.side * (prices - trade.entry) / planned
    return max(0.0, float(gains.max())), min(0.0, float(gains.min()))


def stop_price(trade: Trade) -> float:
    return trade.entry - trade.side * trade.planned_loss / trade.units


def significant(value: float, digits: int = 5) -> float:
    return float(f"{value:.{digits}g}")


def one_trade(trade: Trade, row: dict, prices: np.ndarray, equity: np.ndarray) -> dict:
    """One row. Days are places in the list of dates. `row` turns a date into its place."""
    opened, closed = row[trade.opened], row[trade.closed]
    balance = float(equity[opened - 1])  # an order is sized one fixing before it is filled
    best, worst = best_and_worst(trade, prices[opened : closed + 1])
    return {
        "currency": trade.currency,
        "side": trade.side,
        "opened": opened,
        "closed": closed,
        "days": (trade.closed - trade.opened).days,
        "entry": round(trade.entry, 10),
        "exit": round(trade.exit, 10),
        "stop": significant(stop_price(trade), 6),
        "units": round(trade.units, 2),
        "balance": round(balance, 2),
        "size": round(trade.units * trade.entry / balance, 5),
        "planned": round(trade.planned_loss, 2),
        **bill(trade),
        "share": round(trade.net_pnl / balance, 6),
        "multiple": round(trade.net_pnl / trade.planned_loss, 4),
        "won": int(trade.net_pnl > 0),  # one trade made less than half a cent
        "best": round(best, 3),
        "worst": round(worst, 3),
        "exit_reason": trade.exit_reason,
        "halved": row[trade.halvings[0]] if trade.halvings else None,
    }


def blotter(replay: Replay, rules: dict) -> dict:
    result, market = replay.result, replay.market
    first = market.dates.index(result.dates[0])
    price = market.price[first : first + len(result.dates)]
    row = {day: t for t, day in enumerate(result.dates)}
    decisions = {(row[d.day] + 1, d.currency): d for d in opening_decisions(result)}

    reasons: dict[str, int] = {}  # many trades share a sentence, so each is written once
    trades = []
    for trade in result.trades:
        j = CURRENCIES.index(trade.currency)
        entry = one_trade(trade, row, price[:, j], result.equity)
        decided = entry["opened"] - 1
        decision = decisions[entry["opened"], trade.currency]
        text = sentence(decision, replay.votes.reading[first + decided, j], rules)
        entry["votes"] = list(decision.votes)
        entry["reason"] = reasons.setdefault(text, len(reasons))
        # After a large fall the account trades at half size for a while.
        entry["half_size"] = int(result.size_factor[decided] < 1)
        trades.append(entry)

    return {
        "dates": [day.isoformat() for day in result.dates],
        "prices": {
            name: [significant(p) for p in price[:, j].tolist()]
            for j, name in enumerate(CURRENCIES)
        },
        "reasons": list(reasons),
        "trades": {name: [trade[name] for trade in trades] for name in trades[0]},
    }


def page(rules: dict) -> dict:
    return {
        "factors": list(FACTORS),
        "holding_charge_pct": rules["costs"]["financing_markup_pct"],
        "periods": {period: blotter(replay_period(rules, period), rules) for period in PERIODS},
    }
