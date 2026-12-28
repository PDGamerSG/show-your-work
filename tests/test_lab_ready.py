"""The checklist, the band and the two documents that repeat their numbers."""

import json
from datetime import date

import numpy as np
import pytest

from lab import LABEL, ready
from showwork.export import WEB_DATA
from showwork.rules import ROOT, load_rules

RULES = load_rules()
BAND = {"lowest": -0.05, "lower": -0.02, "middle": 0.0, "upper": 0.02, "highest": 0.05}


@pytest.fixture(scope="module")
def made():
    return ready.page(RULES)


def read(path):
    return json.loads((WEB_DATA / path).read_text(encoding="utf-8"))


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        (-0.9, "below"),
        (-0.0501, "below"),
        (-0.05, "low"),  # as bad as the worst year is still a year we have seen
        (-0.0201, "low"),
        (-0.02, "middle"),
        (0.0, "middle"),
        (0.02, "middle"),
        (0.0201, "high"),
        (0.05, "high"),
        (0.0501, "above"),
        (0.9, "above"),
    ],
)
def test_every_edge_of_every_zone(value, expected):
    assert ready.zone(value, BAND) == expected


def test_each_zone_has_words_and_each_tested_year_is_inside(made):
    assert [z["id"] for z in ready.ZONES] == ["below", "low", "middle", "high", "above"]
    zones = [ready.zone(y["return"], made["band"]) for y in made["years"]]
    assert set(zones) == {"low", "middle", "high"}


def test_a_spread_worked_out_by_hand():
    found = ready.spread([0.03, -0.01, 0.01, -0.02, 0.0])
    assert found == {
        "lowest": -0.02,
        "lower": -0.01,
        "middle": 0.0,
        "upper": 0.01,
        "highest": 0.03,
        "lost": 2,
        "count": 5,
    }


def test_rolling_returns_worked_out_by_hand():
    balance = np.array([100.0, 110.0, 121.0, 60.5])
    assert ready.rolling(balance, 2) == pytest.approx([0.21, -0.45])


def test_the_record_length_does_not_use_our_own_result():
    # The textbook sum: (1.96 + 0.84) squared, over the Sharpe ratio squared.
    assert ready.years_needed(0.5) == pytest.approx((1.96 + 0.8416) ** 2 / 0.25, abs=0.01)
    assert ready.years_needed(1.0) == pytest.approx(ready.years_needed(0.5) / 4)
    assert ready.chance_to_tell(0.5, ready.years_needed(0.5)) == pytest.approx(0.8)
    assert ready.chance_to_tell(0.0, 10) == pytest.approx(0.025)


def test_a_check_changes_when_its_numbers_change():
    good = {"final": (0.001, 0.02), "development": (0.002, 0.03)}
    assert ready.range_above_zero(good)[0] == "met"
    assert ready.range_above_zero({**good, "development": (-0.001, 0.03)})[0] == "not met"

    trades = {"left_out": 10, "count": 50, "without_best": 5.0, "without_both": 9.0}
    assert ready.without_best_trades(trades)[0] == "met"
    assert ready.without_best_trades({**trades, "without_best": -5.0})[0] == "not met"

    winner, other = ({"name": "A", "verdict": v} for v in ("Better than luck", "Can't tell"))
    assert ready.beats_luck({"final": [winner] * 5, "development": [winner] * 5})[0] == "met"
    mixed = {"final": [winner] * 5, "development": [winner] * 4 + [other]}
    assert ready.beats_luck(mixed)[0] == "not met"

    def costs(final):
        return {
            "final": {"cost_check": [{"multiple": 2, "total_return": final}]},
            "development": {"cost_check": [{"multiple": 2, "total_return": -0.1}]},
        }

    assert ready.twice_the_costs(costs(0.01))[0] == "met"
    assert ready.twice_the_costs(costs(0.0))[0] == "not met"


def test_late_orders_look_at_one_week_and_still_report_the_first_loss():
    steps = [{"first": d, "last": d, "total": t} for d, t in enumerate([0.1, 0.05, 0.02, -0.01])]
    steps += [{"first": d, "last": d, "total": 0.01} for d in (4, 5, 6)]
    assert ready.filled_late(steps)[0] == "not met"
    steps[3]["total"] = 0.03
    steps[6]["total"] = -0.02
    word, sentence = ready.filled_late(steps)
    assert word == "met"
    assert "At 6 days late it returned" in sentence


def test_limit_days_and_the_stop_that_counts_them():
    bad = [date(2020, 3, 2), date(2020, 3, 9), date(2021, 3, 2)]
    text = " ".join(ready.stops(BAND, -0.11, bad, RULES))
    assert "on 3 days, twice in the same month 1 times" in text
    assert "falls more than 11.0%" in text


def test_the_years_match_the_published_months(made):
    for period in ("development", "final"):
        growth = {}
        for month in read(f"{period}/months.json"):
            year = int(month["month"][:4])
            growth[year] = growth.get(year, 1.0) * (1 + month["return"])
        found = {y["year"]: y["return"] for y in made["years"] if y["period"] == period}
        assert found.keys() == growth.keys()
        for year, value in growth.items():
            assert found[year] == pytest.approx(value - 1, abs=2e-5)


def test_the_short_year_is_named(made):
    assert [y["year"] for y in made["years"]] == list(range(2005, 2027))
    short = made["short_year"]
    assert (short["year"], short["until"]) == (2026, "2026-12-24")
    assert short["fixings"] < short["usual"][0]


def test_most_years_without_skill_land_inside_too(made):
    # So landing inside cannot be a sign of an edge.
    assert made["no_skill"]["inside"] > 0.9


def test_the_answer_is_not_ready(made):
    states = [row["state"] for row in made["rows"]]
    assert set(states) <= {"met", "not met", "not started"}
    assert made["met"] == states.count("met") < len(states)


def test_the_saved_file_is_what_the_code_gives(made):
    saved = read("lab/ready.json")
    assert saved == json.loads(json.dumps({"label": LABEL, **made}))


# The documents


def doc(name):
    return (ROOT / "docs" / name).read_text(encoding="utf-8")


def plain(text):
    return text.replace("\N{MINUS SIGN}", "-")


def test_the_bar_in_the_document_is_the_bar_on_the_page(made):
    text = doc("BEFORE_REAL_MONEY.md")
    assert f"{made['met']} of {len(made['rows'])} checks are met" in text
    for row in made["rows"]:
        line = next(li for li in text.splitlines() if li.startswith(f"| {row['check']} |"))
        assert line.endswith(f"| {row['state']} | {plain(row['now'])} |")
    for stop in made["stops"]:
        assert f"- {plain(stop)}" in text


def test_the_band_in_the_document(made):
    text = doc("BEFORE_REAL_MONEY.md")
    band, rolling = made["band"], made["rolling"]
    names = ("Lowest", "Lower quarter", "Middle", "Upper quarter", "Highest")
    for name, key in zip(names, ("lowest", "lower", "middle", "upper", "highest"), strict=True):
        assert f"| {name} | {band[key]:+.1%} | {rolling[key]:+.1%} |" in text
    lost = f"{band['lost']} of {band['count']} | {rolling['lost']:,} of {rolling['count']:,}"
    assert f"| Lost money | {lost} |" in text
    lowest, lower, upper, highest = (
        f"{band[key]:+.1%}" for key in ("lowest", "lower", "upper", "highest")
    )
    for part in (
        f"below {lowest} |",
        f"from {lowest} to {lower} |",
        f"from {lower} to {upper} |",
        f"from {upper} to {highest} |",
        f"above {highest} |",
        f"highest year is {made['short_year']['highest_without']:+.1%}",
        f"{made['no_skill']['tries']:,} years with the same daily swings",
        f"{made['no_skill']['inside']:.0%} of them landed inside",
        f"about 1 chance in {band['count'] + 1} of",
        f"about {made['record']['years']:.0f} years",
        f"about {made['record']['after_one_year']:.0%}",
    ):
        assert part in text, part


def test_every_trap_has_a_true_number():
    text = doc("HOW_TO_READ_RESULTS.md")
    old, new = (read(f"{p}/summary.json") for p in ("development", "final"))
    size = {p: {r["name"]: r for r in read(f"{p}/same_money.json")["rows"]} for p in ready.PERIODS}
    fakes = {p: read(f"{p}/money.json")["system"]["beaten"] for p in ready.PERIODS}
    late = {
        p: {s["first"]: s["total"] for s in read(f"{p}/late.json")["steps"]} for p in ready.PERIODS
    }
    storm = {p: read(f"{p}/factors.json")[3] for p in ready.PERIODS}
    tuning = read("tuning.json")["outcome"]
    team = max(read("teams.json")["teams"], key=lambda t: t["development"]["total_return"])
    trades = read("final/trades.json")
    still_open = [t["net_pnl"] for t in trades if t["exit_reason"] == "end of test"]
    hold = read("final/equity.json")["hold_all"][-1] / 1_000_000 - 1
    low, high = new["mean_daily_low"] * 252, new["mean_daily_high"] * 252

    assert storm["final"]["removal_lift"] < 0
    assert storm["development"]["best_year"] == 2008
    assert len(still_open) == 4
    assert new["hold_all_exposure"] / new["average_exposure"] == pytest.approx(2, abs=0.05)
    for part in (
        f"we made {new['total_return']:.1%}",
        f"at the same size lost {-size['final']['bought']['total_return']:.1%}",
        f"we lost {-old['total_return']:.1%}",
        f"simple choice lost {-size['development']['bought']['total_return']:.1%}",
        f"beat {fakes['final']} of these fakes",
        f"only {fakes['development']} in practice",
        f"is {low:+.1%} to {high:+.1%}",
        f"costs the final test made {new['cost_check'][2]['total_return']:.1%}",
        f"two days late it made {late['final'][2]:.1%}",
        f"best of {tuning['mixes']} mixes of settings made {tuning['best_practice']:.1%}",
        f"lost {-tuning['its_final']:.1%} in the final test, and came {tuning['its_place']}th",
        f"made {team['development']['total_return']:.1%}. "
        f"Then it lost {-team['final']['total_return']:.1%}",
        f"made {old['cost_check'][0]['total_return']:.1%} with no costs",
        f"{storm['development']['best_year_share']:.0%} of Storm's gain",
        f"The {read('final/leaving_out.json')['trades']['make_up_profit']} best of "
        f"{new['trades']} trades",
        f"made ${sum(still_open):,.0f}",
        f"which is {sum(still_open) / sum(t['net_pnl'] for t in trades):.0%} of the profit",
        f"Only {new['win_rate']:.0%} of trades won",
        f"${new['average_win']:,.0f} and the average loss ${-new['average_loss']:,.0f}",
        f"currencies lost {-hold:.1%}",
        f"{read('final/dollar.json')['share']:.0%} of the daily swings",
        f"five days late made {late['development'][5]:.1%}",
        f"beat {storm['development']['fakes_beaten']} of 999, not 997",
    ):
        assert part in text, part
