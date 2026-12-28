import json
from datetime import date, timedelta

import numpy as np
import pytest

from afterwards import LABEL
from afterwards.waiting import longest_below_high, middle_wait, waiting, waits
from showwork.export import WEB_DATA
from showwork.rules import load_rules
from showwork.study import replay_period

RULES = load_rules()


@pytest.fixture(scope="module", params=("development", "final"))
def replay(request):
    return replay_period(RULES, request.param)


def days(count):
    return [date(2020, 1, 30) + timedelta(days=n) for n in range(count)]


def test_five_starts_by_hand():
    # 30 Jan to 4 Feb. The balance goes 100, 90, 105, 100, 80, 110.
    found = waits(days(6), np.array([100.0, 90, 105, 100, 80, 110]))
    assert (found["start_days"], found["never"]) == (5, 0)
    # The first start is ahead on day 2, but back at 100 on day 3. It is ahead for good on day 5.
    january, february = found["starts"]
    assert january == {
        "date": "2020-01-30",
        "balance": 100.0,
        "ahead": "2020-02-04",
        "days": 5,
        "deepest": -0.2,
        "deepest_date": "2020-02-03",
    }
    # The second month starts at 105 and falls to 80: 80 / 105 - 1.
    assert (february["date"], february["days"], february["deepest"]) == ("2020-02-01", 3, -0.2381)
    # The five waits are 5, 4, 3, 2 and 1 days.
    assert found["middle_days"] == 3
    # Below an earlier high on 90, 100 and 80: three days of six.
    assert found["days_below_high"] == 0.5
    assert found["longest_below_high"] == {
        "from": "2020-02-01",
        "to": "2020-02-04",
        "days": 3,
        "recovered": True,
    }


def test_a_start_that_never_got_ahead():
    # Ending level with the start is not ahead.
    found = waits(days(3), np.array([100.0, 95, 100]))
    start = found["starts"][0]
    assert (start["ahead"], start["days"], start["deepest"]) == (None, None, -0.05)
    assert found["never"] == 1


def test_a_balance_that_only_rises_never_waits_under_a_high():
    found = waits(days(3), np.array([100.0, 101, 102]))
    assert found["longest_below_high"] is None
    assert found["days_below_high"] == 0
    assert found["starts"][0]["days"] == 1
    assert found["starts"][0]["deepest"] == 0


def test_a_high_that_was_not_reached_again_counts_to_the_end():
    longest = longest_below_high(days(4), np.array([100.0, 90, 95, 99]))
    assert (longest["days"], longest["recovered"]) == (3, False)
    # A fall on the last day is a wait too.
    assert longest_below_high(days(2), np.array([100.0, 90]))["days"] == 1


def test_never_counts_as_the_longest_wait():
    assert middle_wait([None, 4, 9]) == 9
    assert middle_wait([None, 4, None]) is None
    assert middle_wait([8, 2, 4, 6]) == 4


def test_the_waits_agree_with_the_published_daily_balances(replay):
    """Count again from the page's own daily files, one day at a time."""
    balance = {}
    for file in sorted((WEB_DATA / replay.period / "days").glob("*.json")):
        for day, row in json.loads(file.read_text(encoding="utf-8")).items():
            balance[day] = row["equity"]
    for start in waiting(replay, RULES)["starts"]:
        ahead = None
        for day in sorted(balance):
            if day > start["date"]:
                if balance[day] <= start["balance"]:
                    ahead = None
                elif ahead is None:
                    ahead = day
        assert start["ahead"] == ahead, start["date"]


def test_the_page_file_is_up_to_date(replay):
    file = WEB_DATA / replay.period / "waiting.json"
    expected = {"label": LABEL, **waiting(replay, RULES)}
    assert json.loads(file.read_text(encoding="utf-8")) == expected
