import json
from datetime import date, timedelta

import numpy as np
import pytest

from lab import LABEL, PERIODS, mix
from lab.mix import Table, best, calm, fitted, mixed
from lab.signals import open_bench
from showwork.export import WEB_DATA
from showwork.rules import load_rules

RULES = load_rules()
SAVED = json.loads((WEB_DATA / "lab" / "mix.json").read_text(encoding="utf-8"))
WAYS = {way["id"]: way for way in SAVED["ways"]}


@pytest.fixture(scope="module")
def bench():
    return open_bench(RULES)


@pytest.fixture(scope="module")
def tables(bench):
    return mix.balances(bench, mix.systems(bench))


def table(*rows, start=date(2020, 1, 30)):
    """One row a day, from Thursday 30 January 2020."""
    days = tuple(start + timedelta(days=i) for i in range(len(rows)))
    return Table(days, np.array(rows, dtype=float))


HALVES = np.array([0.5, 0.5])


# Mixing


def test_money_moves_at_the_end_of_a_month_or_never():
    # The first doubles in January. In February it halves, and the other stands still.
    small = table([1, 1], [2, 1], [1, 1])
    assert mixed(small, HALVES).tolist() == [1, 1.5, 1.125]  # 1.5 is split again
    assert mixed(small, HALVES, monthly=False).tolist() == [1, 1.5, 1]


def test_a_new_split_starts_at_the_close_of_the_year_before():
    small = table([1, 1], [2, 1], [4, 1], [4, 3], start=date(2019, 12, 30))
    parts = {2019: np.array([1.0, 0]), 2020: np.array([0, 1.0])}
    for monthly in (True, False):
        assert mixed(small, parts, monthly=monthly).tolist() == [1, 2, 2, 6]


def test_a_table_of_splits_gives_the_same_as_one_at_a_time(tables):
    splits = mix.random_splits(3, 15, 1)
    together = mixed(tables["final"], splits)
    for i, split in enumerate(splits):
        assert together[:, i] == pytest.approx(mixed(tables["final"], split), rel=1e-12)


def test_the_four_numbers_of_a_small_account():
    # From a Saturday, so the balances end two weeks and two years.
    small = table([1.0], [1.1], [1.1], [1.1], [0.99], start=date(2019, 12, 28))
    found = mix.numbers(small, small.balance[:, 0])
    assert found["total"] == -0.01
    assert found["fall"] == found["daily_fall"] == -0.1
    assert found["worst_year"] == [2020, -0.1]
    weekly = np.array([0.01, 0.03])
    assert mix.swing(weekly) == pytest.approx(0.01 * np.sqrt(2) * np.sqrt(52))
    assert mix.score(weekly) == pytest.approx(0.02 * 52 / mix.swing(weekly))
    assert mix.score(np.zeros(5)) == 0


# Ways to split


def test_the_simple_ways_by_hand():
    weekly = np.array([[0.01, 0.02, 0, 0.03], [-0.01, -0.02, 0, 0.01]])
    parts = calm(weekly)
    assert parts == pytest.approx([0.4, 0.2, 0, 0.4])  # swings of 1, 2, none and 1
    assert best(weekly).tolist() == [0, 0, 0, 1]
    assert best(weekly, 2).tolist() == [0, 0, 0.5, 0.5]


def test_the_fitted_split_is_the_best_one_that_a_search_can_find():
    rng = np.random.default_rng(3)
    weekly = rng.normal([0.002, 0.001, -0.001, 0.0015], [0.01, 0.005, 0.01, 0.02], (400, 4))
    parts = fitted(weekly)
    assert parts.sum() == pytest.approx(1) and (parts >= 0).all()
    found = mix.score(weekly @ parts)
    tried = mix.score(weekly @ mix.random_splits(50_000, 4, 4).T).max()
    assert tried <= found + 1e-12 and tried == pytest.approx(found, rel=0.01)
    # With two unlinked systems the split is average over variance.
    pair = np.array([[3, 1], [1, 1], [3, -0.5], [1, -0.5]]) / 100
    ratio = pair.mean(axis=0) / pair.var(axis=0)
    assert fitted(pair) == pytest.approx(ratio / ratio.sum())


def test_the_fitted_split_stays_in_cash_when_everything_lost():
    assert not fitted(np.array([[-0.01, -0.03], [-0.02, 0.01]])).any()
    assert mix.with_cash(np.zeros(2)).tolist() == [0, 0, 1]


def test_the_middle_rule_goes_by_its_place_in_the_list():
    assert [mix.middle(range(n)) for n in (3, 4, 6, 9, 12)] == [1, 1, 2, 4, 5]


def test_a_january_split_knows_earlier_years_only(tables):
    changed = {
        period: Table(
            t.dates, np.where((np.array(t.dates) >= date(2012, 1, 1))[:, None], 7, 1) * t.balance
        )
        for period, t in tables.items()
    }
    real, other = mix.every_january(tables, fitted), mix.every_january(changed, fitted)
    for year in range(2005, 2013):
        assert real[year] == pytest.approx(other[year])
    assert real[2013] != pytest.approx(other[2013])
    # In 2017 only practice is known, so both ways of fitting agree.
    assert real[2017].round(5).tolist() == pytest.approx(WAYS["fitted"]["parts"])


# The saved file


def close(a, b):
    """Equal, but for the last digit of a number."""
    if isinstance(a, dict):
        assert a.keys() == b.keys()
        for key in a:
            close(a[key], b[key])
    elif isinstance(a, list) and not all(isinstance(v, int | float) for v in a):
        assert len(a) == len(b)
        for one, other in zip(a, b, strict=True):
            close(one, other)
    elif isinstance(a, list | float | int) and not isinstance(a, bool):
        assert a == pytest.approx(b, rel=2e-6, abs=2e-4)
    else:
        assert a == b


def test_the_saved_file_is_what_the_code_gives(bench):
    saved = dict(SAVED)
    assert saved.pop("label") == LABEL
    close(json.loads(json.dumps(mix.build(bench))), saved)


def test_our_system_alone_is_the_published_one():
    textbook = json.loads((WEB_DATA / "lab" / "textbook.json").read_text(encoding="utf-8"))
    for period in PERIODS:
        summary = json.loads((WEB_DATA / period / "summary.json").read_text(encoding="utf-8"))
        ours = WAYS["ours"]["results"][period]
        assert ours["total"] == pytest.approx(summary["total_return"], abs=1e-5)
        assert ours["daily_fall"] == pytest.approx(summary["largest_drawdown"], abs=1e-5)
        plain = {row["name"]: row[period]["total_return"] for row in textbook["plain"]}
        balance = SAVED["periods"][period]["balance"]
        assert balance[12][-1] / 1e6 - 1 == pytest.approx(plain["Always buy all nine"], abs=1e-5)
        assert balance[13][-1] / 1e6 - 1 == pytest.approx(plain["Always sell all nine"], abs=1e-5)


def test_the_shape_that_the_page_needs():
    assert len(SAVED["systems"]) == 15 and SAVED["systems"][-1]["id"] == "cash"
    for way in SAVED["ways"]:
        for parts in (way["parts"], *way.get("yearly", {}).values()):
            assert sum(parts) == pytest.approx(1, abs=1e-4) and min(parts) >= 0
    for period in PERIODS:
        found = SAVED["periods"][period]
        assert {len(row) for row in found["balance"]} == {len(found["dates"])}
        assert set(found["balance"][-1]) == {1_000_000}  # cash
        assert SAVED["links"][period][0][-1] is None


def test_the_numbers_we_quote():
    practice, final = (WAYS["fitted"]["results"][period] for period in PERIODS)
    assert (practice["total"], final["total"]) == (0.05689, -0.08278)
    assert [SAVED["random"][p]["beats"] for p in PERIODS] == [1000, 707]
    assert [SAVED["random"][p]["beats_total"] for p in PERIODS] == [1000, 446]
    assert [SAVED["effect"][p]["deeper"] for p in PERIODS] == [14, 12]
    gaps = [SAVED["effect"][p]["gap"] for p in PERIODS]
    assert gaps[0]["low"] < 0 < gaps[0]["high"] and gaps[1]["high"] < 0
