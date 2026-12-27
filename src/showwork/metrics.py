"""Turns one replay into the numbers people ask for."""

from __future__ import annotations

from collections.abc import Sequence
from datetime import date
from itertools import groupby

import numpy as np

from showwork.types import Result

FIXINGS_A_YEAR = 252


def yearly_return(daily: np.ndarray) -> float:
    """Average daily return times 252. Simple, not compounded."""
    return float(np.mean(daily) * FIXINGS_A_YEAR)


def yearly_volatility(daily: np.ndarray) -> float:
    return float(np.std(daily, ddof=1) * np.sqrt(FIXINGS_A_YEAR))


def sharpe(daily: np.ndarray) -> float:
    volatility = yearly_volatility(daily)
    return yearly_return(daily) / volatility if volatility > 0 else 0.0


def drawdown(equity: np.ndarray) -> np.ndarray:
    """How far below its highest point so far the balance is, as a negative share."""
    return equity / np.maximum.accumulate(equity) - 1.0


def largest_drawdown(dates: Sequence[date], equity: np.ndarray) -> tuple[float, date, date]:
    falls = drawdown(equity)
    bottom = int(np.argmin(falls))
    top = int(np.argmax(equity[: bottom + 1]))
    return float(falls[bottom]), dates[top], dates[bottom]


def monthly_returns(dates: Sequence[date], equity: np.ndarray) -> list[tuple[str, float]]:
    """Return of each calendar month, measured from the last balance of the month before."""
    months = []
    previous = equity[0]
    for month, rows in groupby(range(len(dates)), key=lambda row: dates[row].strftime("%Y-%m")):
        last = equity[list(rows)[-1]]
        months.append((month, float(last / previous - 1.0)))
        previous = last
    return months


def yearly_table(dates: Sequence[date], result: Result) -> list[dict]:
    table = []
    previous = result.equity[0]
    for year, group in groupby(range(len(dates)), key=lambda row: dates[row].year):
        rows = list(group)
        last = result.equity[rows[-1]]
        table.append(
            {
                "year": year,
                "price": float(result.price_pnl[rows].sum()),
                "interest": float(result.carry_pnl[rows].sum()),
                "costs": float(result.costs[rows].sum()),
                "return": float(last / previous - 1.0),
                "largest_drawdown": float(drawdown(np.append(previous, result.equity[rows])).min()),
                "trades_closed": sum(trade.closed.year == year for trade in result.trades),
            }
        )
        previous = last
    return table


def trade_summary(result: Result) -> dict:
    """A win is a trade that made money after its costs."""
    profits = np.array([trade.net_pnl for trade in result.trades])
    wins, losses = profits[profits > 0], profits[profits <= 0]
    return {
        "trades": len(profits),
        "wins": len(wins),
        "win_rate": len(wins) / len(profits) if len(profits) else None,
        "average_win": float(wins.mean()) if len(wins) else None,
        "average_loss": float(losses.mean()) if len(losses) else None,
        "profit_factor": float(wins.sum() / -losses.sum()) if losses.sum() < 0 else None,
    }


def weekly_rows(dates: Sequence[date]) -> list[int]:
    """The last row of each calendar week. Keeps the page's charts small."""
    weeks = groupby(range(len(dates)), key=lambda row: dates[row].isocalendar()[:2])
    return [list(rows)[-1] for _, rows in weeks]
