import json

import pytest

from afterwards import LABEL
from afterwards.rules_off import SWITCHES, acted, rules_off, without
from showwork.export import WEB_DATA
from showwork.rules import load_rules
from showwork.study import count_limits, replay_period

RULES = load_rules()


@pytest.fixture(scope="module", params=("development", "final"))
def replay(request):
    return replay_period(RULES, request.param)


@pytest.fixture(scope="module")
def table(replay):
    return rules_off(replay, RULES)


def test_the_published_file(replay, table):
    path = WEB_DATA / replay.period / "rules_off.json"
    assert json.loads(path.read_text(encoding="utf-8")) == {"label": LABEL, **table}


def test_our_own_row_is_the_published_result(replay, table):
    folder = WEB_DATA / replay.period
    summary = json.loads((folder / "summary.json").read_text(encoding="utf-8"))
    trades = json.loads((folder / "trades.json").read_text(encoding="utf-8"))
    ours = table["ours"]
    assert ours["total_return"] == pytest.approx(summary["total_return"], abs=1e-6)
    assert ours["trades"] == len(trades)
    assert ours["worst_trade"] == pytest.approx(min(t["return_on_equity"] for t in trades))


def test_a_rule_that_never_acted_changes_nothing(table):
    quiet = [row for row in table["rows"] if row["acted"] == 0]
    assert quiet  # some limits were never tested, and the page must say so
    for row in quiet:
        assert row["same"]
        assert {key: row[key] for key in table["ours"]} == table["ours"]


def test_the_counts_agree_with_the_report(replay):
    ours, report = acted(replay.result, RULES), count_limits(replay.result, RULES)
    assert ours["stop"] == report["stops"]
    assert ours["cooling"] == report["refused_after_stop"]
    assert ours["exposure"] == report["cut_to_fit"] + report["refused_no_room"]
    assert (ours["pause"], ours["retire"]) == (report["drawdown_days"], report["retired_days"])


def test_without_the_stop_nothing_is_stopped_and_sizes_stay(replay):
    free = without(replay, RULES, "stop")
    assert all(trade.exit_reason != "stop" for trade in free.trades)
    # Until the first stop the two accounts are the same, so the sizes were not touched.
    first = min(t.closed for t in replay.result.trades if t.exit_reason == "stop")
    row = replay.result.dates.index(first)
    assert free.equity[: row + 1].tolist()[:-1] == replay.result.equity[: row + 1].tolist()[:-1]


def test_only_one_rule_moves():
    for name, changes in SWITCHES.items():
        assert len(changes) <= 2, name
    assert RULES["sizing"]["planned_loss"] == 0.005  # the published rules are left alone
