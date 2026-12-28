import json
from dataclasses import replace
from datetime import date, timedelta

import numpy as np
import pytest

from lab import LABEL, PERIODS, families, learned, textbook
from lab.families import MONTH, WEEK, best_against_worst, breakout, held, looks, majority
from lab.signals import open_bench
from showwork.export import WEB_DATA
from showwork.factors import cast_votes
from showwork.rules import load_rules

RULES = load_rules()
SAVED = json.loads((WEB_DATA / "lab" / "textbook.json").read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def bench():
    return open_bench(RULES)


def column(*values):
    return np.array(values, dtype=float)[:, None]


# The rules


def test_ranking_buys_the_top_sells_the_bottom_and_skips_a_tie_at_the_border():
    score = np.array([[5.0, 4, 3, 2, 1], [5, 5, 3, 2, 1], [np.nan, 4, 3, 2, 1]])
    assert best_against_worst(score, 1).tolist() == [
        [1, 0, 0, 0, -1],
        [0, 0, 0, 0, -1],  # two share first place, so neither is bought
        [0, 1, 0, 0, -1],
    ]
    assert best_against_worst(score, 2)[1].tolist() == [1, 1, 0, -1, -1]
    # Too few known values for two on each side.
    assert not best_against_worst(np.array([[1.0, 2, 3, np.nan]]), 2).any()


def test_a_breakout_enters_at_a_new_extreme_and_leaves_at_the_shorter_one():
    price = column(1, 2, 3, 4, 3.5, 2.5, 2.6, 1)
    # Row 3 passes the high of three days. Row 4 is under the low of one day, so it leaves.
    # Row 5 is under the low of three days, so it sells. Row 6 is above the high of one day.
    assert breakout(price, 3, 1)[:, 0].tolist() == [0, 0, 0, 1, 0, -1, 0, -1]


def test_two_day_rsi_worked_out_by_hand():
    # Moves 0, +2, -1. Up: 0, 1, 0.5. Down: 0, 0, 0.5.
    assert families.two_day_rsi(column(10, 12, 11))[:, 0].tolist() == [50, 100, 50]


def test_a_dip_is_bought_above_the_slow_average_and_sold_after_the_bounce():
    price = np.arange(1.0, 221)
    price[210:213] = 206, 202, 212  # the two-day reading is 20, then 7.7
    signal = families.dips(price[:, None], 10)[:, 0]
    assert signal[209:213].tolist() == [0, 0, 1, 0]
    assert families.dips(500 - price[:, None], 10)[209:213, 0].tolist() == [0, 0, -1, 0]


def test_rules_look_again_at_the_first_fixing_of_a_week_or_month():
    days = [date(2024, 1, 30) + timedelta(days=n) for n in (0, 1, 2, 3, 6)]  # Tue to Fri, Mon
    assert looks(days, MONTH).tolist() == [True, False, True, False, False]
    assert looks(days, WEEK).tolist() == [True, False, False, False, True]
    kept = held(np.array([[1], [0], [-1], [1], [0]]), looks(days, MONTH))
    assert kept[:, 0].tolist() == [1, 1, -1, -1, -1]


def test_a_mix_takes_the_side_of_the_majority():
    votes = [np.array([[1, 1, -1, 0]]), np.array([[1, -1, -1, 0]]), np.array([[-1, 0, 0, 1]])]
    assert majority(votes).tolist() == [[1, 0, -1, 1]]


def signals_of(market):
    votes = cast_votes(market, RULES)
    fixed = families.fixed_rules(market, RULES["decision"]["max_stale_days"])
    return fixed + learned.learned_rules(market, votes)[0]


def test_later_days_change_no_earlier_signal(bench):
    market = bench.market
    cut = next(t for t, day in enumerate(market.dates) if day >= date(2012, 6, 15))
    rng = np.random.default_rng(1)

    def scramble(values):
        values = values.copy()
        order = cut + rng.permutation(len(values) - cut)
        values[cut:] = values[order] * rng.uniform(0.7, 1.4, values[cut:].shape)
        return values

    fields = ["price", "rate", "usd_rate", "real_rate", "crowd", "crowd_history", "crowd_change"]
    other = replace(market, **{name: scramble(getattr(market, name)) for name in fields})
    before, after = signals_of(market), signals_of(other)
    assert len(before) == 68
    for a, b in zip(before, after, strict=True):
        assert np.array_equal(a.signal[:cut], b.signal[:cut]), a.name
        assert not np.array_equal(a.signal[cut:], b.signal[cut:]), a.name
        assert np.isin(a.signal, (-1, 0, 1)).all()


# The rules that learn


def test_ridge_halves_the_weight_of_a_lone_input():
    x = np.array([[-1.0], [1], [-1], [1]])
    weights, mean, spread = learned.fit(x, 3 * x[:, 0])
    assert (weights[0], mean[0], spread[0]) == pytest.approx((1.5, 0, 1))


def test_no_training_answer_reaches_the_fitting_day(bench, monkeypatch):
    market, seen = bench.market, []
    monkeypatch.setattr(
        learned, "fit", lambda x, y: seen.append(len(x)) or (np.zeros(5), np.zeros(5), np.ones(5))
    )
    learned.forecasts(market, np.zeros((*market.price.shape, 5)))
    days = [day.year for day in market.dates]
    assert len(seen) == 22
    for year, size in zip(range(2005, 2027), seen, strict=True):
        last_row = size // 9 - 1  # nine currencies a row, from the first row on
        assert last_row + learned.AHEAD == days.index(year) - 1


# Choosing and what came next


def test_every_january_follows_the_best_record_so_far():
    table = np.array([[0.10, -0.10, 0.0], [0.05, 0.10, -0.2], [0.0, 0.0, 0.5]])
    found = textbook.every_january([2005, 2006, 2007], table, np.array([0.0, 0.1, 0.1]))
    assert [pick["rule"] for pick in found["picks"]] == [0, 1]  # 1.05 x 1.10 beats 1.10 x 0.90
    assert [pick["made"] for pick in found["picks"]] == [-0.1, -0.2]
    assert [pick["place"] for pick in found["picks"]] == [3, 3]
    assert found["total"] == pytest.approx(0.9 * 0.8 - 1)
    assert found["ours"] == pytest.approx(0.21)
    assert found["best"] == {"rule": 2, "total": 0.5}
    assert found["middle"] == pytest.approx(-0.1)


# The luck test


def test_redrawn_days_come_in_runs_and_every_history_is_whole():
    counts = textbook.day_counts(200, 300, 10, 1)
    assert np.all(counts.sum(axis=1) == 200)
    assert counts.mean() == pytest.approx(1)
    assert np.array_equal(counts, textbook.day_counts(200, 300, 10, 1))


def test_the_luck_test_finds_real_skill_and_is_harder_with_more_tries():
    rng = np.random.default_rng(3)
    returns = rng.normal(0, 0.01, (1000, 40))
    counts = textbook.day_counts(1000, 999, 10, 1)
    assert textbook.reality_check(returns, counts)["p"] > 0.05
    returns[:, 7] += 0.002  # about six standard errors
    found = textbook.reality_check(returns, counts)
    assert (found["best"], found["p"], found["p_plain"]) == (7, 0.001, 0.001)
    returns[:, 7] -= 0.0013
    found = textbook.reality_check(returns, counts)
    assert found["p"] > found["p_alone"]


def test_signals_with_no_skill_rarely_pass():
    moves = np.random.default_rng(4).normal(0, 0.006, (1050, 9))
    counts = textbook.day_counts(1050, 499, 10, 1)
    found = textbook.false_alarms(moves, 20, 200, counts, 5)
    assert 0 < found["passed"] < 0.12  # 0.05 expected
    assert [SAVED["luck"][p]["check"]["trials"] for p in PERIODS] == [1000, 1000]
    assert all(0.03 < SAVED["luck"][p]["check"]["passed"] < 0.08 for p in PERIODS)


# The saved file


def test_the_saved_file_is_what_the_code_gives(bench):
    saved = json.loads(json.dumps(SAVED))
    assert saved.pop("label") == LABEL
    for period in PERIODS:
        del saved["luck"][period]["check"]
    assert textbook.build(bench, trials=0) == saved


def test_our_own_numbers_are_the_published_ones():
    for period in PERIODS:
        summary = json.loads((WEB_DATA / period / "summary.json").read_text(encoding="utf-8"))
        ours = SAVED["ours"][period]
        assert ours["total_return"] == pytest.approx(summary["total_return"], abs=1e-5)
        assert ours["trades"] == summary["trades"]
    # Joined years give the final test back.
    years = [pick["ours"] for pick in SAVED["januaries"]["picks"] if pick["year"] >= 2017]
    assert np.prod(np.add(years, 1)) - 1 == pytest.approx(0.12441, abs=1e-4)


def test_the_numbers_we_quote():
    rules, found = SAVED["rules"], SAVED["outcome"]
    assert len(rules) == found["tries"] == 68
    assert len({rule["name"] for rule in rules}) == 68
    best = rules[found["best"]]
    assert best["name"] == "150-day average, checked monthly"
    assert best["development"]["total_return"] == 0.1617
    assert best["final"]["total_return"] == -0.20185
    assert (found["its_place"], found["top_ten_made"], found["made"]) == (68, 0, [18, 4])
    assert SAVED["ours"]["place"] == [47, 1]
