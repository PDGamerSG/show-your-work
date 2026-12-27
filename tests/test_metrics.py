from datetime import date

import numpy as np
import pytest

from showwork import metrics
from showwork.types import Result, Trade

DATES = (
    date(2010, 1, 28),
    date(2010, 1, 29),
    date(2010, 2, 1),
    date(2010, 2, 26),
    date(2010, 3, 1),
)
EQUITY = np.array([100.0, 110.0, 99.0, 88.0, 121.0])


def make_trade(net_pnl, closed=date(2010, 2, 1)):
    return Trade(
        "EUR", 1, DATES[0], closed, 1.0, 1.0, 1.0, net_pnl, 0.0, 0.0, net_pnl, 1.0, "votes"
    )


def make_result(trades=()):
    zeros = np.zeros(5)
    return Result(DATES, EQUITY, zeros, zeros, zeros, zeros, zeros + 1, tuple(trades))


def test_largest_drawdown_runs_from_the_peak_to_the_lowest_point():
    fall, top, bottom = metrics.largest_drawdown(DATES, EQUITY)
    assert fall == pytest.approx(-0.2)
    assert (top, bottom) == (date(2010, 1, 29), date(2010, 2, 26))


def test_months_link_up_to_the_whole_return():
    months = metrics.monthly_returns(DATES, EQUITY)
    assert [name for name, _ in months] == ["2010-01", "2010-02", "2010-03"]
    assert [value for _, value in months] == pytest.approx([0.1, -0.2, 0.375])
    assert np.prod([1 + value for _, value in months]) == pytest.approx(EQUITY[-1] / EQUITY[0])


def test_a_trade_that_only_breaks_even_is_not_a_win():
    summary = metrics.trade_summary(make_result([make_trade(30), make_trade(0), make_trade(-10)]))
    assert (summary["trades"], summary["wins"]) == (3, 1)
    assert summary["win_rate"] == pytest.approx(1 / 3)
    assert summary["average_loss"] == pytest.approx(-5)


def test_no_trades_gives_no_win_rate_instead_of_an_error():
    assert metrics.trade_summary(make_result())["win_rate"] is None


def test_a_flat_balance_has_zero_sharpe():
    assert metrics.sharpe(np.zeros(10)) == 0.0


def test_yearly_table_uses_the_balance_before_the_year_started():
    table = metrics.yearly_table(DATES, make_result([make_trade(5)]))
    assert table[0]["return"] == pytest.approx(0.21)
    assert table[0]["trades_closed"] == 1


def test_weekly_rows_keep_the_last_day_of_each_week():
    assert metrics.weekly_rows(DATES) == [1, 2, 3, 4]
