import json

import pytest

from afterwards import LABEL
from afterwards.refused import group
from showwork.export import WEB_DATA


def row(currency, net_votes, gate, move=0.01):
    return {"currency": currency, "net_votes": net_votes, "gate": gate, "next_20": move}


def test_a_repeated_wish_is_one_run_until_its_side_or_reason_changes_or_a_day_is_missed():
    years = {
        "2005": {
            "2005-12-29": [row("EUR", 2, "NO_ROOM", 0.03), row("JPY", -2, "COOLING_OFF")],
            "2005-12-30": [row("EUR", 3, "NO_ROOM", 0.04), row("JPY", -2, "NO_ROOM")],
        },
        "2006": {
            # The same euro wish carries on over the weekend and the new year.
            "2006-01-02": [row("EUR", 2, "NO_ROOM"), row("JPY", 0, "OK")],
            "2006-01-03": [row("EUR", -2, "NO_ROOM"), row("JPY", 2, "CUT_TO_FIT")],
            "2006-01-04": [row("EUR", 0, "OK"), row("JPY", 2, "STOP_LOSS")],
            "2006-01-05": [row("EUR", -2, "NO_ROOM", None), row("JPY", 0, "OK")],
        },
    }
    days = {y: {d: {"currencies": rows} for d, rows in year.items()} for y, year in years.items()}
    data = group(days)
    runs = [
        (r["currency"], r["side"], r["reason"], r["first"][5:], r["last"][5:], r["days"])
        for r in data["runs"]
    ]
    assert runs == [
        ("EUR", "BUY", "NO_ROOM", "12-29", "01-02", 3),
        ("JPY", "SELL", "COOLING_OFF", "12-29", "12-29", 1),
        ("JPY", "SELL", "NO_ROOM", "12-30", "12-30", 1),
        ("EUR", "SELL", "NO_ROOM", "01-03", "01-03", 1),
        ("EUR", "SELL", "NO_ROOM", "01-05", "01-05", 1),
    ]
    # The votes and the move are those of the first day.
    assert data["runs"][0]["net_votes"] == 2 and data["runs"][0]["next_20"] == 0.03
    assert data["runs"][-1]["next_20"] is None
    assert (data["no_room"], data["cooling_off"], data["cut_to_fit"]) == (6, 1, 1)


@pytest.mark.parametrize(
    "period,no_room,cooling_off,cut,runs",
    [("development", 36, 11, 8, 17), ("final", 66, 8, 26, 20)],
)
def test_saved_file_is_fresh_and_matches_the_published_claim(
    period, no_room, cooling_off, cut, runs
):
    folder = WEB_DATA / period
    saved = json.loads((folder / "refused.json").read_text())
    years = {path.stem: json.loads(path.read_text()) for path in (folder / "days").glob("*.json")}
    found = {"label": LABEL, **group(years)}
    for one, two in zip(found["runs"], saved["runs"], strict=True):
        assert one.pop("next_20") == pytest.approx(two.pop("next_20"))
    assert found == saved
    assert (saved["no_room"], saved["cooling_off"], saved["cut_to_fit"]) == (
        no_room,
        cooling_off,
        cut,
    )
    assert len(saved["runs"]) == runs
    assert sum(run["days"] for run in saved["runs"]) == no_room + cooling_off
    claims = json.loads((folder / "summary.json").read_text())["claims"]
    detail = next(claim["detail"] for claim in claims if claim["id"] == 3)
    assert f"refused {cooling_off} orders" in detail
    assert f"cut {cut} orders and refused {no_room}" in detail
