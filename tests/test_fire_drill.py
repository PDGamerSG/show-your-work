import json
from datetime import date, timedelta

import numpy as np
import pytest

from afterwards import LABEL
from afterwards.fire_drill import BET_SIZES, bigger, deepest_each_month, fire_drill, fired
from showwork.export import WEB_DATA
from showwork.rules import load_rules
from showwork.study import replay_period
from showwork.types import Result

RULES = load_rules()


@pytest.fixture(scope="module", params=("development", "final"))
def drill(request):
    return request.param, fire_drill(replay_period(RULES, request.param), RULES)


def published(period, name):
    return json.loads((WEB_DATA / period / f"{name}.json").read_text(encoding="utf-8"))


def test_only_the_sizes_grow():
    big = bigger(RULES, 3)
    assert big["sizing"]["position_cap"] == pytest.approx(0.9)
    assert big["limits"]["gross"] == pytest.approx(4.5)
    for name in ("daily_loss", "monthly_loss", "halve_drawdown", "flat_drawdown"):
        assert big["limits"][name] == RULES["limits"][name]
    assert big["limits"]["retire_drawdown"] == RULES["limits"]["retire_drawdown"]
    assert RULES["sizing"]["position_cap"] == 0.3  # the published rules are left alone


def test_the_lowest_point_of_each_month():
    days = [date(2020, 1, 30), date(2020, 1, 31), date(2020, 2, 3), date(2020, 2, 4)]
    # January falls from 100 to 90. February makes a new high of 120, then loses a quarter.
    assert deepest_each_month(days, np.array([100.0, 90, 120, 90])) == [-0.1, -0.25]


def test_each_limit_by_hand():
    # The first of March and 24 days after it, all in one month.
    days = tuple(date(2020, 3, 1) + timedelta(days=n) for n in range(25))
    # 100 falls to 93, then to 87. That is 13% down, so all is sold at the next price: 86.
    # The pause lasts 20 days. The balance then falls from 86 to 79, which is 21% below 100.
    # All is sold at the next price again: 77, or 23% below 100.
    equity = np.array([100, 93, 87] + [86] * 19 + [86, 79, 77], dtype=float)
    size = np.array([1, 0.5] + [0] * 20 + [0.5, 0, 0])
    nothing = np.zeros(25)
    result = Result(days, equity, nothing, nothing, nothing, nothing, size, ())
    found = {row["limit"]: row for row in fired(result, RULES)}
    assert found["daily"]["dates"] == ["2020-03-02", "2020-03-03", "2020-03-24"]
    assert found["monthly"]["dates"] == ["2020-03-02"]  # 7% down on the month. It stays on.
    assert found["half"]["dates"] == ["2020-03-02"]
    assert (found["pause"]["dates"], found["pause"]["reached"]) == (["2020-03-03"], [0.14])
    assert (found["stop"]["dates"], found["stop"]["reached"]) == (["2020-03-24"], [0.23])


def test_our_own_bets_give_the_published_result(drill):
    period, data = drill
    summary = published(period, "summary")
    ours = data["sizes"][0]
    assert ours["times"] == 1
    assert ours["with"]["total_return"] == pytest.approx(summary["total_return"], abs=1e-6)
    assert ours["with"]["largest_fall"] == pytest.approx(summary["largest_drawdown"], abs=1e-6)
    # The report says that neither big limit was ever needed.
    dates = {row["limit"]: row["dates"] for row in ours["fired"]}
    assert dates["pause"] == dates["stop"] == []


def test_every_limit_fires_and_the_stop_ends_the_fall(drill):
    period, data = drill
    sizes = {size["times"]: size for size in data["sizes"]}
    assert tuple(sizes) == BET_SIZES
    assert all(row["dates"] for row in sizes[8]["fired"])
    stops = {n: size["fired"][-1]["dates"] for n, size in sizes.items()}
    if period == "development":
        assert stops == {1: [], 2: [], 3: ["2007-07-02"], 4: ["2007-04-10"], 8: ["2006-08-08"]}
    else:
        assert stops == {1: [], 2: [], 3: [], 4: [], 8: ["2025-10-01"]}
    for size in sizes.values():
        on, off = size["with"], size["without"]
        assert on["largest_fall"] >= off["largest_fall"]
        for path in (on, off):
            assert len(path["path"]) == len(data["months"])
            assert min(path["path"]) == pytest.approx(path["largest_fall"], abs=1e-5)
        stop = size["fired"][-1]
        if stop["dates"]:
            # Nothing is held after the stop, so the fall ends where the sale left it.
            assert stop["reached"] == [pytest.approx(-on["largest_fall"], abs=1e-5)]
            assert len(set(on["path"][-6:] if period == "development" else on["path"][-2:])) == 1


def assert_close(found, saved):
    """Equal in every word and date. Another machine may round a last digit differently."""
    if isinstance(saved, dict):
        assert found.keys() == saved.keys()
        for key in saved:
            assert_close(found[key], saved[key])
    elif isinstance(saved, list):
        assert len(found) == len(saved)
        for one, two in zip(found, saved, strict=True):
            assert_close(one, two)
    elif isinstance(saved, float):
        assert found == pytest.approx(saved, abs=1.1e-5)
    else:
        assert found == saved


def test_the_page_file_is_up_to_date(drill):
    period, data = drill
    assert_close({"label": LABEL, **data}, published(period, "fire_drill"))
