from dataclasses import replace
from datetime import date

import numpy as np
import pytest

from showwork.audit import BooksDoNotBalance, check_books
from showwork.engine import run
from showwork.types import CURRENCIES, Order
from test_engine import RULES, example, loss_path, replay


def test_missing_entry_fee_names_first_bad_day_and_amount():
    market, votes = example(5)
    votes.vote[:3, 0, :2] = 1
    result = replay(market, votes)
    check_books(market, result, RULES)
    assert result.costs[1] == 50
    result.costs[1] = 0
    result.equity[1:] += 50
    with pytest.raises(BooksDoNotBalance, match=r"2012-01-02 the equity differs by \$50.00"):
        check_books(market, result, RULES)


def test_audit_catches_bad_day_even_if_final_balance_matches():
    market, votes = example(5)
    result = replay(market, votes)
    result.equity[1] += 0.009
    check_books(market, result, RULES)
    result.equity[2] -= 0.01
    with pytest.raises(BooksDoNotBalance, match=r"2012-01-03 the equity differs by \$0.01"):
        check_books(market, result, RULES)
    result.equity[1] = np.nan
    with pytest.raises(BooksDoNotBalance, match="2012-01-02"):
        check_books(market, result, RULES)


def test_halving_is_a_real_fill_and_audit_does_not_use_recorded_profits():
    market, votes = loss_path(0.76)
    votes.vote[:, 1, :2] = 1
    market.price[4:, 1] = 1.08
    result = replay(market, votes)
    assert result.costs[3] == pytest.approx(38 + 25)
    yen = result.trades[1]
    assert yen.halvings == (market.dates[3],)
    assert yen.costs == pytest.approx(50 + 25 + 27)
    assert yen.price_pnl == pytest.approx(10_000)
    check_books(market, result, RULES)
    trades = tuple(replace(t, net_pnl=0, carry_pnl=0, price_pnl=0) for t in result.trades)
    check_books(market, replace(result, trades=trades), RULES)
    lost_cut = tuple(replace(t, halvings=()) for t in result.trades)
    with pytest.raises(BooksDoNotBalance, match=r"2012-01-30 the equity differs by \$25.00"):
        check_books(market, replace(result, trades=lost_cut), RULES)


@pytest.mark.parametrize("multiple", [0, 1, 2, 3])
def test_reversal_across_year_end_and_final_round_trip(multiple):
    dates = (
        date(2009, 12, 29),
        date(2009, 12, 30),
        date(2009, 12, 31),
        date(2010, 1, 4),
        date(2010, 1, 5),
    )
    market, votes = example(5, dates=dates)
    market.price[:, 3] = np.nan  # A missing price on a currency we never own.
    votes.vote[1, 0, :2] = 1
    votes.vote[2, 0, :2] = -1
    votes.vote[3, 2, :2] = -1
    result = run(market, votes, RULES, dates[1], dates[-1], cost_multiple=multiple)
    assert result.trades[0].closed == result.trades[1].opened == dates[3]
    assert result.trades[2].opened == result.trades[2].closed == dates[-1]
    assert result.costs[1] == 100 * multiple
    check_books(market, result, RULES)


@pytest.mark.parametrize("seed", range(40))
def test_random_replays_balance_and_all_accepted_entries_fit(seed):
    market, votes = example(150)
    rng = np.random.default_rng(seed)
    daily = rng.normal(0, 0.003, market.price.shape)
    market.price[:] = np.exp(daily.cumsum(axis=0))
    market.rate[:] = rng.uniform(-1, 6, market.rate.shape)
    market.usd_rate[:] = rng.uniform(0, 5, market.usd_rate.shape)
    votes.vote[:] = rng.integers(-1, 2, votes.vote.shape)
    result = replay(market, votes, account_limits=bool(seed % 2), cost_multiple=seed % 4)
    check_books(market, result, RULES)
    assert len(result.trades) > 30
    assert sum(t.net_pnl for t in result.trades) == pytest.approx(
        result.equity[-1] - 1_000_000, abs=1e-6
    )
    limits = RULES["limits"]
    n = len(CURRENCIES)
    for i in range(0, len(result.decisions), n):
        row = result.decisions[i : i + n]
        kept = [d.weight for d in row if d.order in (Order.HOLD, Order.RESIZE)]
        gross, net = sum(map(abs, kept)), sum(kept)
        entries = sorted((d for d in row if d.order == Order.OPEN), key=lambda d: -abs(d.net_votes))
        for order in entries:
            size = abs(order.weight)
            gross += size
            net += order.weight
            assert 0 < size <= 0.30
            assert order.planned_loss <= 0.005 + 1e-12
            assert order.stress_loss <= 0.02 + 1e-12
            assert gross <= limits["gross"] + 1e-12
            assert abs(net) <= limits["net_dollar"] + 1e-12


def test_fee_removed_from_the_trade_record_alone():
    market, votes = example(4)
    votes.vote[:2, 0, :2] = 1
    result = replay(market, votes)
    changed = replace(result.trades[0], costs=50)
    with pytest.raises(BooksDoNotBalance, match=r"2012-01-04 the trade fee total differs by \$50"):
        check_books(market, replace(result, trades=(changed,)), RULES)
