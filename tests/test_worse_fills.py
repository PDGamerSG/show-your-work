"""Worse fills, checked by changing the cost rule itself."""

import json

import pytest

from afterwards.worse_fills import worse_fills
from showwork.engine import run
from showwork.export import WEB_DATA
from showwork.rules import load_rules
from showwork.study import replay_period, total_return


@pytest.mark.parametrize("period", ["development", "final"])
def test_the_page_has_these_numbers(period):
    rules = load_rules()
    replay = replay_period(rules, period)
    page = json.loads((WEB_DATA / period / "worse_fills.json").read_text(encoding="utf-8"))
    found = worse_fills(replay, rules)
    assert [r["extra"] for r in page["rows"]] == list(range(21))
    for ours, theirs in zip(found["rows"], page["rows"], strict=True):
        assert ours["total_return"] == pytest.approx(theirs["total_return"], abs=2e-6)
    assert page["gone_at"] == found["gone_at"]
    assert page["charged"] == pytest.approx(found["charged"])

    # A second way: after 2009 nothing is doubled, so a higher cost rule must do the same.
    if period == "final":
        for extra in (5, 8, 9):
            dearer = load_rules()
            for currency in dearer["costs"]["one_way_bp"]:
                dearer["costs"]["one_way_bp"][currency] += extra
            again = run(replay.market, replay.votes, dearer, replay.start, replay.end)
            assert total_return(again) == pytest.approx(
                page["rows"][extra]["total_return"], abs=2e-6
            )
