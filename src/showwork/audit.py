"""Rebuild cash and the value of open positions from the list of trades."""

import numpy as np

from .types import CURRENCIES, Market, Result


class BooksDoNotBalance(ValueError):
    """The daily ledger disagrees with the trades."""


def _fills(result):
    """Signed units held after each fixing and total units traded at that fixing."""
    index = {day: i for i, day in enumerate(result.dates)}
    held = np.zeros((len(index), len(CURRENCIES)))
    traded = np.zeros_like(held)
    for trade in result.trades:
        j = CURRENCIES.index(trade.currency)
        start = index[trade.opened]
        units = trade.units
        traded[start, j] += units
        for day in trade.halvings:
            end = index[day]
            held[start:end, j] += trade.side * units
            units /= 2
            traded[end, j] += units
            start = end
        end = index[trade.closed]
        held[start:end, j] += trade.side * units
        traded[end, j] += units
    return held, traded


def check_books(market: Market, result: Result, rules: dict) -> None:
    """Buy and sell at the market price, then add cash to the marked holdings."""
    dates = result.dates
    start = market.dates.index(dates[0])
    rows = slice(start, start + len(dates))
    if market.dates[rows] != dates:
        raise ValueError("Result dates must match consecutive market fixings")
    price = market.price[rows]
    held, traded = _fills(result)
    unit_change = np.diff(held, axis=0, prepend=0)
    cash_flow = -np.where(unit_change != 0, unit_change * price, 0).sum(axis=1)
    value = np.where(held != 0, held * price, 0)

    costs = rules["costs"]
    spread = np.array([costs["one_way_bp"][c] for c in CURRENCIES])
    fees = np.where(traded != 0, traded * price * spread, 0).sum(axis=1)
    fees *= result.cost_multiple / 10_000
    for i, day in enumerate(dates):
        if day <= costs["early_until"]:
            fees[i] *= costs["early_multiplier"]

    gap = market.rate[rows] - market.usd_rate[rows, None]
    interest = np.where(held != 0, value * gap, 0)
    financing = abs(value) * costs["financing_markup_pct"]
    days = np.diff([d.toordinal() for d in dates])
    cash_flow[1:] += (interest - financing)[:-1].sum(axis=1) * days / 36_500
    cash = 1_000_000 + np.cumsum(cash_flow - fees)
    balance = cash + value.sum(axis=1)

    for i, day in enumerate(dates):
        for name, difference in (
            ("equity", result.equity[i] - balance[i]),
            ("fees", result.costs[i] - fees[i]),
        ):
            if not np.isfinite(difference) or round(abs(float(difference)), 8) >= 0.01:
                raise BooksDoNotBalance(f"On {day} the {name} differs by ${abs(difference):,.2f}.")
