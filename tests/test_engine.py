from dataclasses import replace
from datetime import date, timedelta

import numpy as np
import pytest

from showwork.engine import prepare, run, volatility
from showwork.rules import load_rules, with_changes
from showwork.types import CURRENCIES, FACTORS, Action, Gate, Market, Order, Votes

RULES = load_rules()


def example(n, start=date(2012, 1, 1), dates=None):
    if dates is None:
        dates = tuple(start + timedelta(days=i) for i in range(n))
    prices = np.ones((n, len(CURRENCIES)))
    # A 0.5% rate gap cancels financing for a long position.
    market = Market(
        dates, prices, prices * 0.5, np.zeros(n), *[np.zeros_like(prices) for _ in range(6)]
    )
    vote = np.zeros((*prices.shape, len(FACTORS)), dtype=np.int8)
    return market, Votes(vote, vote.astype(float))


def replay(market, votes, **options):
    return run(
        market, votes, RULES, market.dates[0], market.dates[-1], keep_decisions=True, **options
    )


def decision(result, i, j=0):
    return result.decisions[i * len(CURRENCIES) + j]


@pytest.mark.parametrize(
    "side, monday, tuesday, interest, exit_fee, total",
    [
        (1, 1.4746, 1.4892, [30, -10.10], 74.46, 7172.44),
        (-1, 1.4454, 1.4308, [-60, 0], 71.54, 7095.46),
    ],
)
def test_weekend_trade(side, monday, tuesday, interest, exit_fee, total):
    dates = tuple(date(2012, 3, d) for d in (1, 2, 5, 6, 7))  # Thursday to Wednesday.
    market, votes = example(5, dates=dates)
    market.price[:, 0] = [1, 1.46, monday, tuesday, 2]
    market.rate[:, 0] = [99, 3.5, 0.5, 99, 99]
    market.usd_rate[:] = [25, 2, 1, 25, 25]
    votes.vote[0, 0, :2] = side
    votes.vote[1, 0, 0] = side
    result = replay(market, votes)
    (trade,) = result.trades
    # 250,000 units at Friday's 1.46 earn 10 dollars per point per day.
    assert (trade.side, trade.units, trade.entry, trade.exit) == (side, 250_000, 1.46, tuesday)
    assert (trade.opened, trade.closed, trade.exit_reason) == (dates[1], dates[3], "votes")
    assert result.price_pnl == pytest.approx([0, 0, 3650, 3650, 0], abs=1e-8)
    assert result.carry_pnl == pytest.approx([0, 0, *interest, 0], abs=1e-8)
    assert result.costs == pytest.approx([0, 73, 0, exit_fee, 0])
    assert trade.price_pnl == pytest.approx(7300)
    assert trade.carry_pnl == pytest.approx(sum(interest))
    assert trade.costs == pytest.approx(73 + exit_fee)
    assert trade.net_pnl == pytest.approx(total)
    assert result.equity == pytest.approx(
        [1_000_000, 999_927, 1_003_577 + interest[0], 1_000_000 + total, 1_000_000 + total],
        abs=1e-8,
    )
    assert [decision(result, i).order for i in range(4)] == [
        Order.OPEN,
        Order.HOLD,
        Order.CLOSE,
        Order.NONE,
    ]
    assert decision(result, 1).action == (Action.BUY if side == 1 else Action.SELL)
    assert decision(result, 2).action == Action.STAY_OUT
    assert result.gross[1] == pytest.approx(365_000 / 999_927)
    assert result.gross[3] == 0


def test_reversal_at_one_price_pays_for_both_legs():
    market, votes = example(4)
    market.price[:, 0] = [1, 1, 1, 0.9]
    market.rate[2, 0] = -0.5
    votes.vote[0, 0, :2] = 1
    votes.vote[1, 0, :2] = -1
    result = replay(market, votes)
    long, short = result.trades
    assert long.closed == short.opened == market.dates[2]
    assert long.exit == short.entry == 1
    assert long.units == 250_000
    assert short.units == 249_987.5
    assert result.costs == pytest.approx([0, 50, 99.9975, 44.99775])
    assert result.price_pnl == pytest.approx([0, 0, 0, 24_998.75])
    assert decision(result, 1).order == Order.OPEN
    assert decision(result, 1).weight == -0.25


def test_first_fixing_after_start_last_fill_and_no_order_at_end():
    dates = tuple(date(2012, 3, d) for d in (2, 5, 6, 7))
    market, votes = example(4, dates=dates)
    votes.vote[:, 0, :2] = 1
    result = run(market, votes, RULES, date(2012, 3, 3), dates[2], keep_decisions=True)
    assert result.dates == dates[1:3]
    assert len(result.decisions) == 9
    (trade,) = result.trades
    assert trade.opened == trade.closed == dates[2]
    assert (trade.exit_reason, trade.costs) == ("end of test", 100)
    assert result.equity.tolist() == [1_000_000, 999_900]
    assert result.gross.tolist() == [0, 0]
    single = run(market, votes, RULES, dates[1], dates[1], keep_decisions=True)
    assert single.trades == single.decisions == ()
    assert single.equity.tolist() == [1_000_000]


def test_volatility_uses_the_higher_variance_on_each_day():
    # Decays 1/2 and 1/4. After a quiet day the slower one wins.
    # After the next jump the faster one gives .25 * .000025 + .75 * .0004.
    prices = np.exp(np.array([[0.0], [0.01], [0.01], [0.03]]))
    vol = volatility(prices, [1, 0.5])
    assert vol[:, 0] ** 2 == pytest.approx([0, 0.0001, 0.00005, 0.00030625], abs=1e-14)


def test_warmup_gap_through_stop_and_ten_fixings_without_reentry():
    market, votes = example(18)
    market.price[0, 0] = np.exp(-0.01)
    market.price[3, 0] = 0.94
    market.price[4:, 0] = 0.90
    votes.vote[:, 0, :2] = 1
    result = run(
        market,
        votes,
        RULES,
        market.dates[1],
        market.dates[-1],
        keep_decisions=True,
        account_limits=False,
    )
    first, second = result.trades
    opening = decision(result, 0)
    assert opening.size_limit == "planned loss"
    assert opening.weight == pytest.approx(0.10)
    assert opening.planned_loss == pytest.approx(0.005)
    assert opening.stress_loss == pytest.approx(0.008)
    assert first.opened == market.dates[2]
    assert first.planned_loss == pytest.approx(5_000)
    assert decision(result, 2).gate == Gate.STOP_LOSS
    assert first.closed == market.dates[4]
    assert first.exit_reason == "stop"
    assert first.price_pnl == pytest.approx(-10_000)
    assert first.net_pnl == pytest.approx(-10_038)
    assert [decision(result, i).gate for i in range(3, 13)] == [Gate.COOLING_OFF] * 10
    assert decision(result, 13).order == Order.OPEN
    assert second.opened == market.dates[15]


def test_costs_double_through_december_2009_only():
    dates = (date(2009, 12, 30), date(2009, 12, 31), date(2010, 1, 4))
    market, votes = example(3, dates=dates)
    votes.vote[0, [0, 5, 7], :2] = 1  # 250k at 2 bp, 200k at 3, 200k at 5.
    result = replay(market, votes)
    assert result.costs == pytest.approx([0, 420, 210])
    assert [trade.costs for trade in result.trades] == pytest.approx([150, 180, 300])


def test_entries_use_strength_then_currency_order_and_count_prior_orders():
    market, votes = example(3)
    votes.vote[0, [0, 1, 2, 4], :2] = 1
    votes.vote[0, 7, :3] = 1
    result = replay(market, votes)
    assert [decision(result, 0, j).weight for j in (7, 0, 1, 2, 4)] == pytest.approx(
        [0.2, 0.25, 0.25, 0, 0]
    )
    assert decision(result, 0, 2).gate == Gate.NO_ROOM
    assert decision(result, 0, 4).gate == Gate.NO_ROOM


def test_exits_free_room_and_held_positions_count_first():
    market, votes = example(4)
    votes.vote[:2, [0, 1], :2] = 1
    votes.vote[0, 2, :2] = 1
    votes.vote[1, 3, :3] = 1
    votes.vote[1, 4, :2] = 1
    result = replay(market, votes, cost_multiple=0)
    assert decision(result, 1, 2).order == Order.CLOSE
    assert decision(result, 1, 3).weight == pytest.approx(2 / 17)
    assert decision(result, 1, 4).gate == Gate.CUT_TO_FIT
    assert decision(result, 1, 4).weight == pytest.approx(0.25 - 2 / 17)
    assert result.gross[2] == pytest.approx(0.75)


def test_only_selected_factors_vote_and_preparation_is_reusable():
    market, votes = example(3)
    votes.vote[0, 0, :] = [1, 1, -1, -1, 0]
    data = prepare(market, RULES)
    assert not replay(market, votes, prepared=data).trades
    assert not replay(market, votes, factors=()).trades
    result = replay(market, votes, factors=("trend", "carry"), prepared=data)
    assert decision(result, 0).votes == (1, 1, 0, 0, 0)
    assert result.trades[0].side == 1
    assert result.trades == replay(market, votes, factors=("trend", "carry")).trades
    with pytest.raises(ValueError, match="Prepare"):
        run(
            market,
            votes,
            with_changes(RULES, **{"sizing.stop_sigmas": 4}),
            *market.dates[::2],
            prepared=data,
        )
    with pytest.raises(ValueError, match="Unknown factor"):
        replay(market, votes, factors=("not_a_factor",))


def test_missing_decision_price_refuses_without_inventing_a_fill():
    market, votes = example(4)
    market.price[0, 0] = np.nan
    votes.vote[:2, 0, :2] = 1
    result = replay(market, votes)
    assert decision(result, 0).gate == Gate.MISSING_PRICE
    assert result.trades[0].opened == market.dates[2]
    market.price[2, 0] = np.nan
    with pytest.raises(ValueError, match="fill price for EUR on 2012-01-03"):
        replay(market, votes)
    market.price[2, 0] = 1
    market.rate[2, 0] = np.nan
    with pytest.raises(ValueError, match="rate for open EUR on 2012-01-04"):
        replay(market, votes)


def test_future_changes_leave_earlier_decisions_and_equity_untouched():
    market, votes = example(60)
    rng = np.random.default_rng(21)
    market.price[:] = np.exp(rng.normal(0, 0.005, market.price.shape).cumsum(axis=0))
    votes.vote[:] = rng.integers(-1, 2, votes.vote.shape)
    baseline = replay(market, votes)
    changed = replace(market, price=market.price.copy(), rate=market.rate.copy())
    changed.price[30:] *= 1.17
    changed.rate[30:] += 3
    result = replay(changed, votes)
    np.testing.assert_array_equal(baseline.equity[:30], result.equity[:30])
    assert baseline.decisions[:270] == result.decisions[:270]
    assert baseline.equity[30] != result.equity[30]


def test_zero_votes_give_flat_equity():
    market, votes = example(30)
    market.price[:] = np.random.default_rng(4).uniform(0.5, 2, market.price.shape)
    result = run(market, votes, RULES, market.dates[0], market.dates[-1])
    assert result.trades == result.decisions == ()
    np.testing.assert_array_equal(result.equity, np.full(30, 1_000_000))
    assert not result.returns.any()


def test_doubling_fees_on_the_same_fills_reduces_profit_by_one_set_of_fees():
    market, votes = example(4)
    votes.vote[:2, [0, 5, 7], :2] = 1
    market.price[3] = 1.02
    result = replay(market, votes)
    double = replay(market, votes, cost_multiple=2)
    assert [t.units for t in double.trades] == pytest.approx([250_000, 200_000, 200_000])
    assert double.price_pnl.tolist() == result.price_pnl.tolist()
    assert double.equity[-1] == pytest.approx(result.equity[-1] - 424.20, abs=1e-8)
    assert double.equity[-1] < result.equity[-1]


def loss_path(price, n=7, start=date(2012, 1, 27)):
    market, votes = example(n, start=start)
    market.price[2:, 0] = price
    votes.vote[:, 0, :2] = 1
    votes.vote[:2, 1, :2] = 1  # A second exit by votes on the same day as the loss.
    votes.vote[2:, 2, :2] = 1
    return market, votes


def test_daily_pause_blocks_only_the_next_fill_and_allows_both_exits():
    market, votes = loss_path(0.94)
    result = replay(market, votes, cost_multiple=0)
    assert result.equity[2] == 985_000
    assert decision(result, 2, 2).gate == Gate.DAILY_LOSS
    assert decision(result, 3, 2).order == Order.OPEN
    stop, exit_by_votes, new = result.trades[:3]
    assert stop.closed == exit_by_votes.closed == market.dates[3]
    assert (stop.exit_reason, exit_by_votes.exit_reason) == ("stop", "votes")
    assert new.opened == market.dates[4]
    assert new.units == 246_250


def test_monthly_pause_latches_until_first_fill_of_new_month():
    market, votes = loss_path(0.84)
    # The euro recovers on its exit, but the month's pause still applies.
    market.price[3:, 0] = 1
    result = replay(market, votes, cost_multiple=0)
    assert result.equity[2:4].tolist() == [960_000, 1_000_000]
    assert decision(result, 2, 2).gate == Gate.MONTHLY_LOSS
    assert decision(result, 3, 2).gate == Gate.MONTHLY_LOSS
    assert decision(result, 3, 0).gate == Gate.MONTHLY_LOSS  # Before cooling off.
    assert decision(result, 4, 2).gate == Gate.OK
    assert result.trades[0].closed == result.trades[1].closed == date(2012, 1, 30)
    assert result.trades[2].opened == date(2012, 2, 1)


def test_first_day_of_month_counts_against_previous_month_end():
    market, votes = loss_path(0.84, start=date(2012, 1, 30))
    result = replay(market, votes, cost_multiple=0)
    assert market.dates[2] == date(2012, 2, 1)
    assert decision(result, 2, 2).gate == Gate.MONTHLY_LOSS
    assert decision(result, 5, 2).gate == Gate.MONTHLY_LOSS
    assert len(result.trades) == 2


def test_six_percent_halves_remaining_positions_once_and_new_entries_too():
    market, votes = loss_path(0.76)
    votes.vote[:, 1, :2] = 1
    market.price[3:, 1] = 1.04
    market.price[4:, 1] = 1.08
    result = replay(market, votes, cost_multiple=0)
    assert result.equity[:5].tolist() == [1_000_000, 1_000_000, 940_000, 950_000, 955_000]
    assert result.size_factor.tolist() == [1, 1, 0.5, 1, 1, 1, 1]
    assert decision(result, 2, 1).order == Order.RESIZE
    assert decision(result, 2, 1).weight == pytest.approx(125_000 / 940_000)
    assert decision(result, 3, 1).order == Order.HOLD
    yen = result.trades[1]
    assert yen.units == 250_000
    assert yen.halvings == (market.dates[3],)
    assert yen.price_pnl == pytest.approx(15_000)
    assert yen.exit_reason == "end of test"
    market.price[:, 1] = 1
    result = replay(market, votes, cost_multiple=0)
    assert result.size_factor.tolist() == [1, 1, 0.5, 0.5, 0.5, 0.5, 0.5]
    assert decision(result, 4, 2).weight == 0.125
    assert result.trades[2].units == 117_500


@pytest.mark.parametrize(
    "price, gate, reason",
    [
        (0.52, Gate.DRAWDOWN_PAUSE, "drawdown"),
        (0.20, Gate.RETIRED, "retired"),
    ],
)
def test_full_halts_force_exits_and_block_the_right_fill_dates(price, gate, reason):
    market, votes = loss_path(price, n=30)
    votes.vote[:, 1, :2] = 1
    result = replay(market, votes, cost_multiple=0)
    assert [trade.exit_reason for trade in result.trades[:2]] == [reason, reason]
    assert result.trades[0].closed == result.trades[1].closed == market.dates[3]
    assert decision(result, 2, 1).order == Order.CLOSE
    assert decision(result, 2, 1).gate == gate
    assert [decision(result, i, 2).gate for i in range(2, 22)] == [gate] * 20
    assert not result.gross[3:23].any()
    if gate == Gate.RETIRED:
        assert len(result.trades) == 2
        assert not result.size_factor[2:].any()
    else:
        assert decision(result, 22, 2).weight == 0.125
        pound = next(trade for trade in result.trades if trade.currency == "GBP")
        assert pound.opened == market.dates[23]
        assert pound.units == 110_000


def test_no_account_limits_keeps_stops_cooling_and_exposure_limits():
    market, votes = loss_path(0.20)
    votes.vote[2:, 3:, :2] = 1
    result = replay(market, votes, cost_multiple=0, account_limits=False)
    assert result.size_factor.tolist() == [1] * 7
    assert decision(result, 2).gate == Gate.STOP_LOSS
    assert decision(result, 3).gate == Gate.COOLING_OFF
    assert decision(result, 2, 2).order == Order.OPEN
    assert decision(result, 2, 8).gate == Gate.NO_ROOM
    assert result.gross[3] == pytest.approx(0.75)


def test_invalid_votes_and_bad_inputs_fail_clearly():
    market, votes = example(3)
    votes.vote[0, 0, 2] = 2
    with pytest.raises(ValueError, match="Each vote"):
        replay(market, votes)
    assert not replay(market, votes, factors=("trend",)).trades
    with pytest.raises(ValueError, match="Cost multiple"):
        replay(market, votes, cost_multiple=-1)
    with pytest.raises(ValueError, match="No fixings"):
        run(market, votes, RULES, market.dates[-1], market.dates[0])
    with pytest.raises(ValueError, match="increasing order"):
        prepare(replace(market, dates=market.dates[::-1]), RULES)


def test_a_refused_reversal_still_closes_the_old_position():
    market, votes = loss_path(0.94)
    votes.vote[2, 1, :2] = -1
    result = replay(market, votes, cost_multiple=0)
    assert decision(result, 2, 1).order == Order.CLOSE
    assert decision(result, 2, 1).gate == Gate.DAILY_LOSS
    yen = [t for t in result.trades if t.currency == "JPY"]
    assert len(yen) == 1 and yen[0].closed == market.dates[3]


def test_higher_costs_on_random_fixed_fills_never_help():
    rng = np.random.default_rng(32)
    for _ in range(30):
        market, votes = example(5)
        votes.vote[0, :, :2] = rng.choice([-1, 1], size=(9, 1))
        market.price[1:] = rng.uniform(0.95, 1.05, size=(4, 9))
        base = replay(market, votes, account_limits=False)
        higher = replay(market, votes, account_limits=False, cost_multiple=2)
        assert base.trades
        for a, b in zip(base.trades, higher.trades, strict=True):
            assert (a.currency, a.opened, a.closed, a.units) == (
                b.currency,
                b.opened,
                b.closed,
                b.units,
            )
            assert b.net_pnl == pytest.approx(a.net_pnl - a.costs)
        assert higher.equity[-1] < base.equity[-1]


def test_crossing_six_percent_twice_does_not_halve_the_same_position_twice():
    market, votes = loss_path(0.76)
    votes.vote[:, 1, :2] = 1
    market.price[3:, 1] = 1.04
    votes.vote[:, 4, :2] = 1  # A third position, whose fall causes the second crossing.
    market.price[4:, 4] = 0.9
    result = replay(market, votes, cost_multiple=0)
    assert result.size_factor.tolist()[:5] == [1, 1, 0.5, 1, 0.5]
    assert decision(result, 4, 1).order == Order.HOLD
    yen = next(trade for trade in result.trades if trade.currency == "JPY")
    assert yen.halvings == (market.dates[3],)
