import json
from copy import deepcopy

import numpy as np

from showwork import drills
from showwork.rules import load_rules, with_changes


def test_all_six_drills_produce_the_web_fields_and_leave_rules_alone():
    rules = load_rules()
    original = deepcopy(rules)
    reports = drills.run_drills(rules)
    assert rules == original
    assert json.loads(json.dumps(reports, allow_nan=False)) == reports
    assert [report["id"] for report in reports] == [
        "knight",
        "swapped_quote",
        "missing_price",
        "edited_rule",
        "lookahead",
        "swiss",
    ]
    for report in reports:
        assert set(report) == {
            "id",
            "title",
            "story",
            "injected",
            "without_control",
            "with_control",
            "caught_by",
            "passed",
        }
        assert report["passed"] is True
        assert all(isinstance(v, str) and v.strip() for k, v in report.items() if k != "passed")
        assert report["with_control"] != report["without_control"]


def test_numbers_in_the_reports():
    knight, swapped, missing, edited, leak, swiss = drills.run_drills(load_rules())
    # One extra entry costs $50. Two trades each lose $2,500 plus $99.50 and financing.
    assert "$5,212.63" in knight["without_control"]
    assert "2012-01-11" in knight["with_control"]
    assert "$50.00" in knight["with_control"]
    assert "$90,000.00" in swapped["without_control"]
    assert "0.80 is 1.25 upside down" in swapped["with_control"]
    assert "25%" in missing["without_control"]
    assert "refused" in missing["with_control"]
    assert "25% to 15%" in edited["without_control"]
    assert "+1" in leak["without_control"]
    assert "to 0" in leak["with_control"]
    # 300,000 x 17% versus (20,000 / 17%) x 17%. Both pay for 2.17 dollars per unit.
    assert "$51,139.12" in swiss["without_control"]
    assert "$20,000.00" in swiss["with_control"]
    assert "$54.56" in swiss["with_control"]


def test_broken_controls_do_not_get_a_pass(monkeypatch):
    monkeypatch.setattr(drills, "check_books", lambda *args: None)
    monkeypatch.setattr(drills, "_fingerprint", lambda rules: b"unchanged")
    monkeypatch.setattr(drills, "_leaking_vote", lambda prices: np.zeros(len(prices), dtype=int))
    rules = with_changes(
        load_rules(),
        **{
            "sizing.stress_gap.EUR": 1.0,
            "sizing.stress_gap.CHF": 0.08,
        },
    )
    reports = drills.run_drills(rules)
    assert {row["id"] for row in reports if not row["passed"]} == {
        "knight",
        "swapped_quote",
        "edited_rule",
        "lookahead",
        "swiss",
    }
