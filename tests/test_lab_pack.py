import json
from collections import Counter

import numpy as np
import pytest

from lab import LABEL, PERIODS, pack
from lab.signals import votes_from_net
from showwork.engine import run
from showwork.export import WEB_DATA
from showwork.rules import load_rules
from showwork.study import count_limits, period_dates
from showwork.types import CURRENCIES, FACTORS

RULES = load_rules()
FILE = WEB_DATA / "lab" / "pack.json"
SAVED = json.loads(FILE.read_text(encoding="utf-8"))
CHECKS = {check["name"]: check for check in SAVED["checks"]}


@pytest.fixture(scope="module")
def desk():
    return pack.Desk(RULES)


def filled(changes, days):
    """Write a column that is stored as its changes back into one value a day."""
    result = np.full(days, np.nan)
    for row, value in zip(changes["rows"], changes["values"], strict=True):
        result[row:] = np.nan if value is None else value
    return result


# Small cases by hand


def test_changes_and_steps_worked_out_by_hand():
    assert pack.when_changed(np.array([np.nan, 1.5, 1.5, 2])) == {
        "rows": [0, 1, 3],
        "values": [None, 1.5, 2.0],
    }
    assert pack.as_whole(np.array([1.25, 1.3])) == (2, [125, 130])
    assert pack.steps([125, 130, 128]) == [125, 5, -2]


@pytest.mark.parametrize(("enter", "leave"), [(4, 3), (5, 0), (5, -1), (6, 2)])
def test_squeezed_votes_lead_to_the_same_decisions(enter, leave):
    net = np.arange(-8, 9)[:, None]
    small, small_enter, small_leave = pack.squeezed(net, enter, leave)
    assert abs(small).max() <= len(FACTORS)
    for side in (1, -1):
        assert np.array_equal(side * net <= leave, side * small <= small_leave)
    assert np.array_equal(abs(net) >= enter, abs(small) >= small_enter)
    wants = abs(net[:, 0]) >= enter
    assert np.array_equal(np.argsort(-abs(net[wants, 0]), kind="stable"),
                          np.argsort(-abs(small[wants, 0]), kind="stable"))  # fmt: skip


def test_too_many_levels_are_refused():
    with pytest.raises(ValueError, match="levels"):
        pack.squeezed(np.arange(-9, 10)[:, None], 2, 0)


# The market in the file


def test_the_file_gives_back_the_market(desk):
    market, saved = desk.bench.market, SAVED["market"]
    days = len(market.dates)
    assert len(saved["gaps"]) == days
    assert sum(saved["gaps"]) == (market.dates[-1] - market.dates[0]).days
    columns = [np.cumsum(q["steps"]) / 10 ** q["digits"] for q in saved["quotes"]]
    price = np.column_stack([columns[0], *(columns[0] / other for other in columns[1:])])
    assert np.array_equal(price, market.price)  # to the last bit
    fresh = market.rate_age <= RULES["decision"]["max_stale_days"]
    assert np.array_equal(filled(saved["usd_rate"], days), market.usd_rate)
    for j in range(len(CURRENCIES)):
        assert np.array_equal(filled(saved["rates"][j], days), market.rate[:, j], equal_nan=True)
        assert np.array_equal(filled(saved["rate_fresh"][j], days), fresh[:, j])
        real = filled(saved["consumer_prices"][j], days) + np.log(price[:, j])
        assert np.allclose(real, market.real_rate[:, j], rtol=0, atol=1e-9)


def test_the_file_is_small_and_reaches_far_enough_back():
    assert FILE.stat().st_size < 1_000_000
    assert SAVED["periods"]["development"][0] > 5 * pack.YEAR


# The systems


def test_our_settings_read_back_as_our_rules_and_votes(desk):
    assert pack.changed_rules(RULES, desk.ours) == RULES
    assert np.array_equal(pack.net_votes(desk.bench, RULES, desk.ours), desk.bench.net)


def test_our_system_and_the_textbook_agree_with_what_we_published():
    textbook = json.loads((WEB_DATA / "lab" / "textbook.json").read_text(encoding="utf-8"))
    rules = {rule["name"]: rule for rule in textbook["rules"]}
    pairs = {
        "Our system": textbook["ours"],
        "High interest": rules["Highest interest, 3 against 3"],
        "Recent losers": rules["Losers of 1 week, 2 against 2"],
        "200-day average": rules["200-day average, checked daily"],
        "New highs of 20 days": rules["New high or low of 20 days, leave at 10"],
        "Strongest of a month": rules["Strongest over 1 month, 1 against 1"],
    }
    for name, published in pairs.items():
        for period in PERIODS:
            ours, theirs = CHECKS[name][period], published[period]
            assert ours["trades"] == theirs["trades"], name
            assert ours["total_return"] == pytest.approx(theirs["total_return"], abs=1e-5)
    assert [CHECKS["Our system"][p]["trades"] for p in PERIODS] == [568, 382]


def test_every_limit_acts_in_some_test_system(desk):
    runs = [CHECKS[name][period] for name in CHECKS for period in PERIODS]
    assert len(CHECKS) >= 25
    assert {reason for r in runs for reason in r["reasons"]} == {
        "votes", "stop", "drawdown", "retired", "end of test"
    }  # fmt: skip
    assert any(r["half_size_days"] for r in runs)
    assert any(r["trades"] == 0 for r in runs)

    # The other limits leave a mark only in the decisions, so look at those of two systems.
    acted = Counter()
    for name in ("Wide open, one vote", "Tight exposure limits"):
        s = desk.ours | CHECKS[name]["settings"]
        rules = pack.changed_rules(RULES, s)
        votes = votes_from_net(pack.net_votes(desk.bench, rules, s))
        dates = period_dates(RULES, "final")
        result = run(desk.bench.market, votes, rules, *dates, keep_decisions=True)
        assert pack.trades_key(result) == CHECKS[name]["final"]["trades_key"]
        acted.update(count_limits(result, rules))
    assert all(acted.values()), acted


def test_the_saved_file_is_what_the_code_makes(monkeypatch, desk):
    monkeypatch.setattr(pack, "Desk", lambda rules: desk)
    page = json.loads(json.dumps({"label": LABEL, **pack.page(RULES)}, allow_nan=False))
    assert page.keys() == SAVED.keys()
    for name in page.keys() - {"market", "checks"}:
        assert page[name] == SAVED[name], name
    for name, column in page["market"].items():
        if name != "consumer_prices":  # rounded logs, compared above
            assert column == SAVED["market"][name], name
    for now, saved in zip(page["checks"], SAVED["checks"], strict=True):
        assert (now["name"], now["settings"]) == (saved["name"], saved["settings"])
        for period in PERIODS:
            for key, value in now[period].items():
                assert value == pytest.approx(saved[period][key], abs=0.011), (now["name"], key)
