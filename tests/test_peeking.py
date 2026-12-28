import json
from datetime import date
from types import SimpleNamespace

import numpy as np
import pytest

from afterwards import peeking
from showwork.export import WEB_DATA
from showwork.freeze import check
from showwork.rules import ROOT, load_rules
from showwork.types import Votes

RULES = load_rules()
CUT = date(2020, 5, 29)


def rng():
    return np.random.default_rng(1)


def test_only_prices_after_the_cut_are_replaced():
    rows = [
        {"Date": "2020-06-01", "USD": "1.11", "SEK": "N/A", "": ""},
        {"Date": "2020-05-29", "USD": "1.10", "SEK": "10.5", "": ""},
    ]
    assert peeking.scramble_prices(rows, CUT, rng()) == 1
    assert rows[1] == {"Date": "2020-05-29", "USD": "1.10", "SEK": "10.5", "": ""}
    assert rows[0]["SEK"] == "N/A"
    # One random step from the last public price, not from the hidden one.
    step = np.exp(rng().normal(0, peeking.DAILY_MOVE))
    assert float(rows[0]["USD"]) == pytest.approx(1.10 * step, abs=1e-5)


def test_a_rate_is_usable_from_the_day_after_its_date():
    rows = [
        {"date": "2020-05-28", "USD": "0.25", "JPY": ""},
        {"date": "2020-05-29", "USD": "0.25", "JPY": ""},
    ]
    assert peeking.scramble_rates(rows, CUT, rng()) == 1
    assert rows[0]["USD"] == "0.25"
    assert rows[1]["USD"] != "0.25"
    assert rows[1]["JPY"] == ""


@pytest.mark.parametrize(
    ("cut", "public"),
    [
        (date(2020, 5, 30), 0),
        (date(2020, 5, 31), 1),
        (date(2020, 6, 29), 1),
        (date(2020, 6, 30), 2),
    ],
)
def test_january_consumer_prices_are_public_on_the_last_day_of_may(cut, public):
    rows = [{"month": f"2020-0{month}", "USD": "100"} for month in (1, 2, 3)]
    assert peeking.scramble_consumer_prices(rows, cut, rng(), 4) == 3 - public
    assert [row["USD"] == "100" for row in rows] == [i < public for i in range(3)]


def test_a_position_report_is_public_from_its_first_usable_day():
    report = {"open_interest": "9", "noncomm_long": "5", "noncomm_short": "4"}
    rows = [
        {"report_date": "2020-05-19", "first_usable_ecb_fixing": "2020-05-29", **report},
        {"report_date": "2020-05-26", "first_usable_ecb_fixing": "2020-06-01", **report},
    ]
    assert peeking.scramble_positions(rows, CUT, rng()) == 5
    assert rows[0]["open_interest"] == "9"
    assert int(rows[1]["open_interest"]) >= 10_000


def test_the_cheat_votes_with_a_later_day():
    vote = np.array([1, 2, 3, 4]).reshape(4, 1, 1)
    assert peeking.read_ahead(Votes(vote, vote), 0).vote.ravel().tolist() == [1, 2, 3, 4]
    assert peeking.read_ahead(Votes(vote, vote), 1).vote.ravel().tolist() == [2, 3, 4, 0]
    assert peeking.read_ahead(Votes(vote, vote), 2).vote.ravel().tolist() == [3, 4, 0, 0]


def test_changes_after_the_cut_do_not_count():
    days = (date(2020, 5, 28), CUT, date(2020, 6, 1))

    def result(actions, equity):
        decisions = [SimpleNamespace(day=d, action=a) for d, a in zip(days, actions, strict=True)]
        return SimpleNamespace(dates=days, decisions=decisions, equity=np.array(equity))

    counts = peeking.count_changes(
        [result(["BUY", "BUY", "BUY"], [1.0, 2.0, 3.0])],
        [result(["BUY", "SELL", "SELL"], [1.0, 2.0, 9.0])],
        CUT,
    )
    assert counts == {
        "decisions": 2, "decisions_changed": 1, "balances": 2, "balances_changed": 0,
        "later": 1, "later_changed": 1,
    }  # fmt: skip


def published():
    return json.loads((WEB_DATA / "peeking.json").read_text(encoding="utf-8"))


def test_the_real_future_changes_nothing_earlier_and_both_cheats_are_caught():
    """Two of the published cuts, from the raw files, against the file the page reads."""
    cuts = published()["cuts"]
    peeking.start_worker(RULES)
    for expected in (cuts[20], cuts[180]):
        row = peeking.drawn_cut(date.fromisoformat(expected["date"]), RULES)
        assert row == expected
        assert row["decisions_changed"] == row["balances_changed"] == 0
        assert row["later_changed"] > 0
        assert min(row["cheats_changed"]) > 0
    check(ROOT)  # the repository's own data is as it was


def test_the_published_file_adds_up():
    page = published()
    for period, value in page["honest"].items():
        summary = json.loads((WEB_DATA / period / "summary.json").read_text(encoding="utf-8"))
        assert value == pytest.approx(summary["total_return"], abs=1e-6)
    peeking.stop_if_peeked(page["cuts"])
    for k, cheat in enumerate(page["cheats"]):
        changed = [cut["cheats_changed"][k] for cut in page["cuts"]]
        assert cheat["caught"] == sum(n > 0 for n in changed)
        assert max(changed) <= cheat["reach"]


def test_the_command_stops_if_our_own_system_peeks(monkeypatch):
    honest = peeking.cast_votes
    monkeypatch.setattr(peeking, "cast_votes", lambda *args: peeking.read_ahead(honest(*args), 2))
    monkeypatch.setattr(peeking, "_real", {})
    peeking.start_worker(RULES)
    row, _ = peeking.try_cut(date(2006, 3, 31), RULES)
    with pytest.raises(RuntimeError, match="the future changed the past .* 2006-03-31"):
        peeking.stop_if_peeked([row])
