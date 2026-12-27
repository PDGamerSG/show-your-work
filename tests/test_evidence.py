import json
from dataclasses import FrozenInstanceError
from datetime import date, timedelta
from itertools import combinations, permutations
from types import SimpleNamespace

import numpy as np
import pytest

from showwork.evidence import (
    alone,
    best_year,
    block_bootstrap,
    fair_shares,
    fake_rank,
    fakes,
    holm,
    lineup_picks,
    offsets,
    removal,
    shift_votes,
    study,
    subsets,
    verdict,
)
from showwork.rules import ROOT, load_rules, with_changes
from showwork.types import FACTORS, Votes


def tiny_replay(market, votes, rules, start, end, *, factors, account_limits):
    """Open for one day after the next fixing. The first two days stay flat."""
    assert account_limits is False
    rows = slice(market.dates.index(start), market.dates.index(end) + 1)
    selected = [FACTORS.index(name) for name in factors]
    net = votes.vote[rows, 0, :][:, selected].sum(axis=1)
    position = np.where(abs(net) >= rules["decision"]["enter_votes"], np.sign(net), 0)
    returns = np.zeros(len(position))
    returns[2:] = position[:-2] * market.moves[rows][2:]
    equity = 1024 * np.cumprod(1 + returns)
    return SimpleNamespace(dates=market.dates[rows], returns=returns, equity=equity)


@pytest.fixture
def case():
    # The outer two dates are outside the study.
    dates = tuple(date(2006, 1, 1) + timedelta(days=i) for i in range(10))
    moves = np.array([0, 0, 0, 1 / 8, -1 / 4, 0, 0, 0, 0, 0])
    market = SimpleNamespace(dates=dates, moves=moves)
    vote = np.zeros((10, 1, 5), dtype=np.int8)
    vote[:, 0, 0] = [-1, 1, -1, 0, 0, 0, 0, 0, 0, -1]
    vote[:, 0, 1:3] = 1
    rules = with_changes(
        load_rules(),
        **{"evidence.min_shift": 1, "evidence.fakes": 7, "evidence.bootstrap_draws": 99},
    )
    return market, Votes(vote, vote.astype(float)), rules, dates[1], dates[-2]


def test_shift_moves_one_table_across_all_currencies_and_never_changes_input():
    vote = np.zeros((5, 2, 5), dtype=np.int8)
    vote[:, :, 2] = [[1, 1], [0, 1], [1, -1], [-1, 0], [-1, -1]]
    reading = np.arange(50, dtype=float).reshape(5, 2, 5)
    votes = Votes(vote.copy(), reading.copy())
    rows = slice(1, 4)
    shifted = shift_votes(votes, 2, 1, rows)
    assert shifted.vote[:, :, 2].tolist() == [[1, 1], [-1, 0], [0, 1], [1, -1], [-1, -1]]
    assert shifted.reading[:, :, 2].tolist() == [[2, 7], [32, 37], [12, 17], [22, 27], [42, 47]]
    for i in (0, 1, 3, 4):
        np.testing.assert_array_equal(shifted.vote[:, :, i], vote[:, :, i])
        np.testing.assert_array_equal(shifted.reading[:, :, i], reading[:, :, i])
    np.testing.assert_array_equal(votes.vote, vote)
    np.testing.assert_array_equal(votes.reading, reading)
    zero = shift_votes(votes, 2, 0, rows)
    np.testing.assert_array_equal(zero.vote, vote)
    np.testing.assert_array_equal(zero.reading, reading)


def test_shifts_are_unique_seeded_and_far_from_zero_in_both_directions():
    rules = load_rules()
    drawn = offsets(3000, rules)
    assert len(drawn) == len(set(drawn)) == 999
    assert min(drawn) >= 252
    assert max(drawn) <= 2748
    np.testing.assert_array_equal(drawn, offsets(3000, rules))
    assert sorted(offsets(506, rules)) == [252, 253, 254]
    assert offsets(504, rules).tolist() == [252]
    with pytest.raises(ValueError, match="504"):
        offsets(503, rules)


def test_fair_shares_split_interactions_and_match_all_120_orders():
    # A fixed 7, a solo 5, a pair worth 6, and a triple worth -3.
    values = {}
    for size in range(6):
        for names in combinations(FACTORS, size):
            group = frozenset(names)
            value = 7 + 5 * ("trend" in group)
            value += 6 * ({"trend", "carry"} <= group)
            value -= 3 * ({"carry", "value", "storm"} <= group)
            values[group] = value
    shares = fair_shares(values)
    assert shares == pytest.approx({"trend": 8, "carry": 2, "value": -1, "storm": -1, "crowd": 0})
    assert sum(shares.values()) == pytest.approx(values[frozenset(FACTORS)] - values[frozenset()])
    total = dict.fromkeys(FACTORS, 0)
    for order in permutations(FACTORS):
        group = frozenset()
        for name in order:
            total[name] += values[group | {name}] - values[group]
            group = group | {name}
    assert shares == pytest.approx({name: gain / 120 for name, gain in total.items()})


def test_same_ledgers_for_removal_shares_and_fakes(case):
    values, full, without = subsets(*case, replay=tiny_replay)
    assert len(values) == 32
    assert values[frozenset({"trend"})] == 0
    # Carry and Value buy on both days. Trend avoids the second day's 25% loss.
    assert values[frozenset({"carry", "value"})] == -3.9375
    assert full.returns.tolist() == [0, 0, 1 / 8, 0, 0, 0, 0, 0]
    assert removal(values)["trend"] == 7.875  # 252 * (1/4) / 8
    assert fair_shares(values)["trend"] == pytest.approx(3.9375)
    assert alone(*case, replay=tiny_replay)["trend"] == 11.8125  # buys, then sells
    assert case[2]["decision"]["enter_votes"] == 2

    lifts, daily = fakes(*case, without, replay=tiny_replay, workers=1)
    # Only shift 7 skips the gain. The other six earn the same as the baseline.
    assert sorted(lifts["trend"]) == [-3.9375, 0, 0, 0, 0, 0, 0]
    shifts = offsets(8, case[2])
    for shift, profit in zip(shifts[lineup_picks(shifts)], daily["trend"], strict=True):
        expected = [0, 0, -128, 32, 0, 0, 0, 0] if shift == 7 else [0] * 8
        assert profit.tolist() == expected


def test_holm_sorts_takes_running_max_caps_and_restores_order():
    # Sorted and multiplied: .05, .08, .063, 1.2, .8
    assert holm([0.021, 0.8, 0.01, 0.6, 0.02]) == pytest.approx([0.08, 1, 0.05, 1, 0.08])
    with pytest.raises(ValueError, match="p-values"):
        holm([0.1, np.nan])


def test_joint_stationary_bootstrap_percentiles_and_centred_tail():
    rules = with_changes(
        load_rules(),
        **{"evidence.seed": 3, "evidence.bootstrap_draws": 7, "evidence.bootstrap_block": 2},
    )
    # Seed 3 gives row pairs 11, 01, 01, 00, 01, 10, 11.
    # First column means: 3, 1, 1, -1, 1, 1, 3. The 2.5th percentile is -1 + .15 * 2.
    # After centring by 1, only the two 3s reach the observed 1.
    low, high, p = block_bootstrap([[-1, 1], [3, -3]], rules)
    assert low == pytest.approx([-0.7, -3])
    assert high == pytest.approx([3, 0.7])
    # For the opposite column, all but those two reach -1. Add one to both counts.
    assert p.tolist() == [3 / 8, 6 / 8]


def test_bootstrap_constant_and_invalid_series():
    rules = load_rules()
    low, high, p = block_bootstrap([[0, 0.5, -1]] * 6, rules)
    assert low.tolist() == high.tolist() == [0, 0.5, -1]
    assert p.tolist() == [1, 0.0001, 1]
    for bad in ([], [float("inf")], [[1, np.nan]]):
        with pytest.raises(ValueError, match="finite"):
            block_bootstrap(bad, rules)


def test_fake_rank_counts_ties_against_the_factor_and_includes_the_real_run():
    assert fake_rank(2, [1, 2, 3, 1]) == (2, 3 / 5)
    assert fake_rank(4, np.array([1, 2, 3, 1])) == (4, 1 / 5)
    assert verdict(0.05, 2, 1) == "Better than luck"
    assert verdict(0.051, 2, 1) == "Can't tell"
    assert verdict(0.6, 1, 1) == "No better than luck"
    assert verdict(1, -1, 1) == "No better than luck"
    with pytest.raises(ValueError, match="finite"):
        fake_rank(2, [np.nan])


def test_bad_replay_or_empty_window_cannot_produce_a_verdict(case):
    market, votes, rules, start, end = case
    with pytest.raises(ValueError, match="no fixings"):
        study(market, votes, rules, end, start, replay=tiny_replay)
    market.moves[3] = np.nan
    with pytest.raises(ValueError, match="non-finite return"):
        study(*case, replay=tiny_replay)


def test_constant_vote_ties_all_its_fakes_even_when_removal_looks_good(case):
    votes = case[1]
    votes.vote[:, 0, 0] = -1
    votes.reading[:, 0, 0] = -1
    result = study(*case, replay=tiny_replay, workers=1)
    row = result.factors[0]
    assert row["removal_lift"] == 3.9375
    assert result.lineup[0]["all_fakes"] == [3.9375] * 7
    assert row["fakes_beaten"] == 0
    assert row["p_raw"] == row["p_holm"] == 1
    assert row["verdict"] == "No better than luck"


def test_study_web_rows_and_daily_profit(case):
    result = study(*case, replay=tiny_replay, workers=1)
    with pytest.raises(FrozenInstanceError):
        result.factors = []
    json.dumps([result.factors, result.lineup], allow_nan=False)
    assert [row["factor"] for row in result.factors] == list(FACTORS)
    row = result.factors[0]
    assert row["votes_cast"] == 1 / 4
    assert row["fakes_beaten"] == row["fakes"] == 7
    assert row["p_raw"] == 1 / 8
    assert row["p_holm"] == 5 / 8
    assert row["fake_median"] == row["fake_p95"] == 0
    assert row["verdict"] == "Can't tell"
    lineup = result.lineup[0]
    assert lineup["dates"] == [f"2006-01-0{i}" for i in range(2, 10)]
    assert len(lineup["curves"]) == 6
    index = lineup["real_index"]
    # After the first trade the balance is 1152. Avoiding the loss saves $288.
    assert lineup["curves"][index] == [0, 0, 0, 288, 288, 288, 288, 288]
    assert result.daily_profit["trend"][index] == [0, 0, 0, 288, 0, 0, 0, 0]


def test_one_and_four_workers_give_identical_results(case):
    serial = study(*case, replay=tiny_replay, workers=1)
    parallel = study(*case, replay=tiny_replay, workers=4)
    assert serial == parallel


def test_synthetic_noise_and_a_vote_that_sees_the_future(monkeypatch):
    monkeypatch.syspath_prepend(ROOT)
    from tools.check_evidence import calibrate

    rules = with_changes(load_rules(), **{"evidence.min_shift": 10, "evidence.fakes": 99})
    passed, positive, best = calibrate(100, 160, rules)
    # At 5% the standard error over 100 runs is about two percentage points.
    assert 0 < passed <= 11
    assert 30 <= positive <= 70
    assert best >= 95


def test_fake_storms_still_vote_against_carry_on_their_new_day():
    vote = np.zeros((4, 2, 5), dtype=np.int8)
    carry, storm = FACTORS.index("carry"), FACTORS.index("storm")
    vote[:, :, carry] = [[1, 0], [1, -1], [-1, 1], [0, 1]]
    vote[0, :, storm] = [-1, 0]  # one stormy day, the first
    votes = Votes(vote, vote.astype(float))
    shifted = shift_votes(votes, storm, 2, slice(0, 4)).vote[:, :, storm]
    assert shifted.tolist() == [[0, 0], [0, 0], [1, -1], [0, 0]]
    unmoved = shift_votes(votes, storm, 0, slice(0, 4)).vote
    np.testing.assert_array_equal(unmoved, vote)


def test_best_year_can_be_more_than_the_whole_gain():
    dates = [date(2007, 12, 31), date(2008, 1, 2), date(2008, 1, 3), date(2009, 1, 2)]
    assert best_year(dates, np.array([-1.0, 2.0, 4.0, -1.0])) == (2008, 1.5)
    assert best_year(dates, np.array([-1.0, 0.5, 0.0, -1.0])) == (2008, None)


def test_drawn_fakes_come_from_five_different_parts_of_the_circle():
    shifts = offsets(3000, load_rules())
    chosen = np.sort(shifts[lineup_picks(shifts)])
    assert len(chosen) == 5
    edges = np.percentile(shifts, [0, 20, 40, 60, 80, 100])
    assert np.all((edges[:-1] - 1 <= chosen) & (chosen <= edges[1:] + 1))
