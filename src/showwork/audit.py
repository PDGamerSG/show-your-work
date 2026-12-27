"""Rebuild cash and the value of open positions from the list of trades."""

import numpy as np

from .types import CURRENCIES, Market, Result


class BooksDoNotBalance(ValueError):
    """The daily ledger disagrees with the trades."""


def _fills(result, unit_fee):
    """Reconstruct signed holdings and charge for every leg, even on a same-day exit."""
    index = {day: i for i, day in enumerate(result.dates)}
    held = np.zeros((len(index), len(CURRENCIES)))
    fees = np.zeros(len(index))
    trade_errors = np.zeros(len(index))
    for trade in result.trades:
        j = CURRENCIES.index(trade.currency)
        start = index[trade.opened]
        units = trade.units
        legs = [(start, units)]
        for day in trade.halvings:
            end = index[day]
            held[start:end, j] += trade.side * units
            units /= 2
            legs.append((end, units))
            start = end
        end = index[trade.closed]
        held[start:end, j] += trade.side * units
        legs.append((end, units))

        total = 0.0
        for i, amount in legs:
            charge = amount * unit_fee[i, j]
            fees[i] += charge
            total += charge
        # A trade only reports a total. It can be checked on the closing day.
        trade_errors[end] = max(abs(total - trade.costs), trade_errors[end])
    return held, fees, trade_errors


def check_books(market: Market, result: Result, rules: dict) -> None:
    """Buy and sell at the market price, then add cash to the marked holdings."""
    dates = result.dates
    start = market.dates.index(dates[0])
    rows = slice(start, start + len(dates))
    if market.dates[rows] != dates:
        raise ValueError("Result dates must match consecutive market fixings")
    price = market.price[rows]
    costs = rules["costs"]
    spread = np.array([costs["one_way_bp"][c] for c in CURRENCIES])
    unit_fee = price * spread * result.cost_multiple / 10_000
    for i, day in enumerate(dates):
        if day <= costs["early_until"]:
            unit_fee[i] *= costs["early_multiplier"]

    held, fees, trade_errors = _fills(result, unit_fee)
    unit_change = np.diff(held, axis=0, prepend=0)
    cash_flow = -np.where(unit_change != 0, unit_change * price, 0).sum(axis=1)
    value = np.where(held != 0, held * price, 0)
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
            ("daily fee total", result.costs[i] - fees[i]),
            ("trade fee total", trade_errors[i]),
        ):
            if not np.isfinite(difference) or round(abs(float(difference)), 8) >= 0.01:
                raise BooksDoNotBalance(f"On {day} the {name} differs by ${abs(difference):,.2f}.")
