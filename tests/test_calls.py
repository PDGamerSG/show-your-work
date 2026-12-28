"""Run with uv run pytest src/afterwards/test_calls.py."""

import json

import pytest

from afterwards.calls import pool
from showwork.export import WEB_DATA


def test_open_position_and_unknown_future_do_not_enter_the_pool():
    def day(order, action, move, gate="OK"):
        row = {
            "currency": "EUR",
            "order": order,
            "action": action,
            "gate": gate,
            "weight": {"BUY": 1, "SELL": -1, "STAY OUT": 0}[action],
            "readings": [],
            "next_20": move,
        }
        return {"currencies": [row]}

    years = {
        "2005": {"2005-12-30": day("open", "BUY", 0.01)},
        "2006": {
            "2006-01-02": day("open", "SELL", -0.03),  # already held
            "2006-01-03": day("close", "STAY OUT", 0.01),
            "2006-01-04": day("none", "STAY OUT", 0.02, "NO_ROOM"),
            "2006-01-05": day("none", "STAY OUT", -0.01),
            "2006-01-06": day("open", "SELL", 0.01),
            "2006-01-09": day("close", "STAY OUT", 0.01),
            "2006-01-10": day("open", "BUY", None),
        },
    }
    result = pool(years, 1)
    assert result["hits"] == 1 and result["trades"] == 2
    assert [row["date"] for row in result["stayed"]] == ["2006-01-05"]
    assert [row["date"] for row in result["refused"]] == ["2006-01-04"]


@pytest.mark.parametrize("period,trades,rate", [("development", 566, 46.1), ("final", 382, 60.5)])
def test_published_rates_and_saved_cases(period, trades, rate):
    folder = WEB_DATA / period
    saved = json.loads((folder / "calls.json").read_text())
    years = {path.stem: json.loads(path.read_text()) for path in (folder / "days").glob("*.json")}
    result = pool(years, saved["seed"])
    assert result["trades"] == trades
    assert round(result["hits"] / trades * 100, 1) == rate
    assert {"label": saved["label"], **result} == saved
