from dataclasses import fields
from datetime import date, timedelta

import numpy as np
import pytest

from showwork.data import load_market
from showwork.factors import cast_votes
from showwork.rules import load_rules, with_changes
from showwork.types import CURRENCIES, FACTORS, Market

TREND, CARRY, VALUE, STORM, CROWD = range(5)


def example(days):
    dates = tuple(date(2008, 1, 1) + timedelta(days=i) for i in range(days))
    shape = (days, len(CURRENCIES))
    return Market(
        dates=dates,
        price=np.ones(shape),
        rate=np.ones(shape),
        usd_rate=np.zeros(days),
        rate_age=np.ones(shape),
        real_rate=np.zeros(shape),
        crowd=np.zeros(shape),
        crowd_age=np.zeros(shape),
        crowd_history=np.full(shape, 0.5),
        crowd_change=np.zeros(shape),
    )


def test_trend_needs_a_majority_and_all_three_prices():
    rules = with_changes(load_rules(), **{"trend.lookbacks": [1, 2, 3]})
    market = example(4)
    market.price[:, 0] = [5, 1, 2, 3]  # Up over one and two, down over three.
    market.price[:, 1] = [5, 4, 3, 2]
    market.price[:, 2] = [2, 2, 1, 2]  # One up and two flat.
    market.price[:, 3] = [np.nan, 1, 2, 3]
    votes = cast_votes(market, rules)
    assert FACTORS == ("trend", "carry", "value", "storm", "crowd")
    assert votes.vote.shape == (4, 9, 5)
    assert votes.vote.dtype == np.int8
    assert not votes.vote[:3, :, TREND].any()
    np.testing.assert_array_equal(votes.vote[3, :4, TREND], [1, -1, 0, 0])
    np.testing.assert_array_equal(votes.reading[3, :4, TREND], [2, -3, 0, np.nan])


def test_carry_gap_in_percentage_points_and_strict_cutoffs():
    market = example(1)
    market.usd_rate[0] = 2
    market.rate[0, :6] = [3, 1.25, 2.5, 1.5, 3, np.nan]
    market.rate_age[0, :5] = [14, 14, 1, 1, 15]
    votes = cast_votes(market, load_rules())
    np.testing.assert_array_equal(votes.vote[0, :6, CARRY], [1, -1, 0, 0, 0, 0])
    np.testing.assert_array_equal(
        votes.reading[0, :6, CARRY], [1, -0.75, 0.5, -0.5, np.nan, np.nan]
    )


def test_decimal_roundoff_cannot_push_an_exact_gap_over_the_cutoff():
    market = example(2)
    market.usd_rate[:] = [0.60, 1.10]
    market.rate[:, 0] = [1.10, 0.60]
    market.real_rate[:, 0] = [0.20, 0.10]
    market.real_rate[:, 1] = [-0.20, -0.10]
    votes = cast_votes(market, with_changes(load_rules(), **{"value.window": 2}))
    np.testing.assert_array_equal(votes.vote[:, 0, CARRY], [0, 0])
    np.testing.assert_array_equal(votes.vote[1, :2, VALUE], [0, 0])


def test_value_includes_today_and_waits_for_a_complete_window():
    market = example(4)
    market.real_rate[:, 0] = [np.nan, 0, 0, -0.12]
    market.real_rate[:, 1] = [2, 0, 0, 0.15]
    market.real_rate[:, 2] = [0, np.nan, 0, 1]
    rules = with_changes(load_rules(), **{"value.window": 3})
    votes = cast_votes(market, rules)
    assert np.isnan(votes.reading[:3, 0, VALUE]).all()
    # -0.12 minus -0.04, and 0.15 minus 0.05.
    np.testing.assert_allclose(votes.reading[3, :3, VALUE], [-0.08, 0.10, np.nan])
    np.testing.assert_array_equal(votes.vote[3, :3, VALUE], [1, -1, 0])


def test_value_does_not_vote_exactly_at_five_percent():
    market = example(2)
    market.real_rate[1, :2] = [-0.1, 0.1]
    rules = with_changes(load_rules(), **{"value.window": 2})
    assert not cast_votes(market, rules).vote[:, :, VALUE].any()


def test_storm_uses_absolute_log_moves_and_only_opposes_a_live_carry_vote():
    market = example(5)
    market.price[:, 0] = [1, 2, 4, 8, 64]
    market.price[:, 1] = [8, 8, 8, 4, 1]
    market.rate[-1, :4] = [1, -1, 0.25, -1]
    market.rate_age[-1, 3] = 15
    rules = with_changes(load_rules(), **{"storm.short_window": 2, "storm.long_window": 4})
    votes = cast_votes(market, rules)
    # In units of log(2)/9 the daily averages are 1, 1, 2, 5. Ratio = (7/2) / (9/4).
    assert np.isnan(votes.reading[:4, :, STORM]).all()
    np.testing.assert_allclose(votes.reading[4, :, STORM], 14 / 9)
    np.testing.assert_array_equal(votes.vote[4, :4, STORM], [-1, 1, 0, 0])


def test_storm_needs_all_currencies_and_a_positive_baseline():
    market = example(4)
    rules = with_changes(load_rules(), **{"storm.short_window": 1, "storm.long_window": 3})
    assert np.isnan(cast_votes(market, rules).reading[:, :, STORM]).all()
    market.price[:, 0] = np.exp([0, 1, 1, 2])
    votes = cast_votes(market, rules)
    assert votes.reading[-1, 0, STORM] == pytest.approx(1.5)
    assert not votes.vote[:, :, STORM].any()
    market.price[1, -1] = np.nan
    market.price[3, 0] = np.exp(4)
    assert np.isnan(cast_votes(market, rules).reading[-1, :, STORM]).all()


def test_crowd_needs_a_fresh_extreme_and_a_move_back():
    market = example(2)
    market.crowd_history[:] = [0.05, 0.95, 0.1, 0.9, 0.95, 0.05, 0.95, 0.05, 0.95]
    market.crowd_change[:] = [0.1, -0.1, 0.1, -0.1, 0, -0.1, 0.1, 0.1, -0.1]
    market.crowd_age[:, :] = [[14], [15]]
    votes = cast_votes(market, load_rules())
    np.testing.assert_array_equal(votes.vote[0, :, CROWD], [1, -1, 0, 0, 0, 0, 0, 0, 0])
    np.testing.assert_array_equal(votes.reading[0, :2, CROWD], [0.05, 0.95])
    assert not votes.vote[1, :, CROWD].any()
    assert np.isnan(votes.reading[1, :, CROWD]).all()
    for code in ("SEK", "NOK"):
        assert np.isnan(votes.reading[:, CURRENCIES.index(code), CROWD]).all()


def test_deleting_every_later_row_leaves_each_vote_and_reading_unchanged():
    rules = load_rules()
    market = load_market(rules)
    full = cast_votes(market, rules)
    for day in (date(2005, 1, 3), date(2008, 10, 8), date(2013, 10, 25), date(2015, 1, 15)):
        stop = market.dates.index(day) + 1
        shorter = Market(
            **{
                f.name: getattr(market, f.name)[:stop].copy()
                if f.name != "dates"
                else market.dates[:stop]
                for f in fields(Market)
            }
        )
        truncated = cast_votes(shorter, rules)
        np.testing.assert_array_equal(truncated.vote, full.vote[:stop])
        np.testing.assert_array_equal(truncated.reading, full.reading[:stop])
