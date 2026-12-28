import json
from datetime import date

import pytest

from afterwards import LABEL
from afterwards.entries import entries
from showwork.export import WEB_DATA
from showwork.study import Replay, replay_period
from test_engine import RULES, example, replay


def test_friday_votes_open_mondays_trade():
    dates = tuple(date(2012, 3, d) for d in (2, 5, 6, 7))
    market, votes = example(4, dates=dates)
    votes.vote[0, 0] = [-1, 1, -1, -1, 0]  # Three sells less one buy.
    result = replay(market, votes)
    period = Replay("development", dates[0], dates[-1], market, votes, result)
    assert entries(period, RULES)["by_trade"] == {
        "2012-03-05-EUR": {
            "decided": "2012-03-02",
            "votes": [-1, 1, -1, -1, 0],
            "net_votes": -2,
            "sentence": (
                "SELL the euro. One factor says buy, three say sell, one has no view. "
                "That reaches the net two we need to open a position."
            ),
        }
    }


@pytest.mark.parametrize("period,count", [("development", 568), ("final", 382)])
def test_every_entry_matches_the_published_day_and_trade(period, count):
    folder = WEB_DATA / period
    saved = json.loads((folder / "entries.json").read_text())
    assert saved == {"label": LABEL, **entries(replay_period(RULES, period), RULES)}
    trades = json.loads((folder / "trades.json").read_text())
    assert len(saved["by_trade"]) == len(trades) == count

    days = {}
    for path in (folder / "days").glob("*.json"):
        days.update(json.loads(path.read_text()))
    for trade in trades:
        code = trade["currency"]
        entry = saved["by_trade"][f"{trade['opened']}-{code}"]
        rows = days[entry["decided"]]["currencies"]
        row = next(r for r in rows if r["currency"] == code)
        assert row["order"] == "open"
        assert row["action"] == trade["side"]
        for key in ("votes", "net_votes", "sentence"):
            assert entry[key] == row[key]
