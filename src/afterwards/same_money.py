"""The same amount invested, without skill.

The published "hold all nine" line holds about twice as much as our system does. Here each
simple choice holds a fixed share of its balance, and the shares come from our own averages.
They use the engine's own prices, interest, financing and trading costs.
"""

from __future__ import annotations

import numpy as np

from showwork.concentration import held_books
from showwork.engine import STARTING_EQUITY, Prepared, prepare
from showwork.study import Replay
from showwork.types import CURRENCIES


def hold(prepared: Prepared, shares: np.ndarray, first: int, last: int) -> np.ndarray:
    """Balance after each fixing. Every fixing trades back to the same shares of the balance."""
    balance = STARTING_EQUITY
    units = np.zeros(len(CURRENCIES))
    path = [balance]
    for t in range(first, last + 1):
        if t > first:
            carry = np.where(units > 0, prepared.long_carry[t - 1], prepared.short_carry[t - 1])
            balance += units @ np.array(prepared.change[t - 1]) + np.abs(units) @ carry
        wanted = shares * balance / np.array(prepared.price[t])
        if t == last:
            wanted = np.zeros(len(CURRENCIES))  # sell everything, as our system does
        balance -= np.abs(wanted - units) @ np.array(prepared.fee[t])
        units = wanted
        path.append(balance)
    return np.array(path)


def outcome(name: str, shares_held: float, balance: np.ndarray) -> dict:
    return {
        "name": name,
        "exposure": round(float(shares_held), 5),
        "total_return": round(float(balance[-1] / balance[0] - 1), 6),
    }


def same_money(replay: Replay, rules: dict) -> dict:
    result, market = replay.result, replay.market
    prepared = prepare(market, rules)
    first, last = (market.dates.index(result.dates[i]) for i in (0, -1))
    ours = result.gross.mean()
    equal = np.full(len(CURRENCIES), ours / len(CURRENCIES))
    books, _ = held_books(market, result)
    choices = (("bought", equal), ("sold", -equal), ("our_average", books.mean(axis=0)))
    return {
        "rows": [
            outcome("system", ours, result.equity),
            *(
                outcome(name, np.abs(shares).sum(), hold(prepared, shares, first, last))
                for name, shares in choices
            ),
        ]
    }
