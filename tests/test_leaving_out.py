import json

import numpy as np
import pytest

from afterwards import LABEL
from afterwards.leaving_out import leaving_out, without_trades, yearly_range
from showwork.export import WEB_DATA
from showwork.rules import load_rules
from showwork.study import replay_period

RULES = load_rules()


@pytest.fixture(scope="module", params=("development", "final"))
def case(request):
    replay = replay_period(RULES, request.param)
    return replay, leaving_out(replay, RULES)


def published(period):
    return json.loads((WEB_DATA / period / "summary.json").read_text(encoding="utf-8"))


def test_the_best_trades_that_make_up_a_profit_by_hand():
    # Ten good, ten bad and one small trade: 50 + 40 + 8 x 1 - 10 x 3 + 2 = 70.
    found = without_trades([50, 40, *[1] * 8, 2, *[-3] * 10])
    assert found == {
        "count": 21,
        "net": 70,
        "make_up_profit": 2,  # 50 is not enough, 50 + 40 is
        "left_out": 10,
        "without_best": -29,  # the ten best are 50, 40, 2 and seven of the ones
        "without_worst": 100,
        "without_both": 1,
    }


def test_a_loss_has_no_profit_to_make_up():
    assert without_trades([5, -9])["make_up_profit"] is None
    assert without_trades([])["make_up_profit"] is None


def test_without_a_loss_every_trade_is_needed():
    assert without_trades([0.1, 0.2, 0.3])["make_up_profit"] == 3


def test_a_steady_gain_has_no_spread():
    # The same gain each day can only be redrawn as itself: 0.0001 x 252 = 2.52% a year.
    assert yearly_range(np.full(40, 0.0001), RULES) == {
        "yearly": 0.0252,
        "low": 0.0252,
        "high": 0.0252,
    }


def test_nothing_left_out_is_the_published_result(case):
    replay, found = case
    summary = published(replay.period)
    whole = found["whole"]
    assert whole["total_return"] == round(summary["total_return"], 5)
    assert whole["trades"] == summary["trades"] == found["trades"]["count"]
    assert whole["yearly"] == pytest.approx(summary["yearly_return"], abs=1e-5)
    assert whole["low"] == pytest.approx(summary["mean_daily_low"] * 252, abs=1e-5)
    assert whole["high"] == pytest.approx(summary["mean_daily_high"] * 252, abs=1e-5)
    profit = summary["end_balance"] - summary["start_balance"]
    assert found["trades"]["net"] == pytest.approx(profit, abs=0.01)


def test_the_years_left_add_up_to_the_whole(case):
    """Each day is left out once, so the averages, weighted by days left, give the whole one."""
    replay, found = case
    days = [day.year for day in replay.result.dates]
    left = [len(days) - days.count(row["year"]) for row in found["years"]]
    together = np.average([row["yearly"] for row in found["years"]], weights=left)
    assert together == pytest.approx(found["whole"]["yearly"], abs=1e-5)


def test_no_single_currency_or_year_changes_the_answer(case):
    """The sentence on the page. If this fails, the words there change by themselves."""
    _, found = case
    sign = np.sign(found["whole"]["total_return"])
    assert len(found["currencies"]) == 9
    assert all(np.sign(row["total_return"]) == sign for row in found["currencies"])
    assert all(np.sign(row["yearly"]) == sign for row in found["years"])
    assert all(row["low"] < 0 < row["high"] for row in found["years"])


def test_the_page_file_is_up_to_date(case):
    replay, found = case
    file = WEB_DATA / replay.period / "leaving_out.json"
    assert json.loads(file.read_text(encoding="utf-8")) == {"label": LABEL, **found}
