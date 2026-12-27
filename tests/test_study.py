import json
from dataclasses import replace
from datetime import date, timedelta

import numpy as np
import pytest

from showwork import cli, data, export, metrics, report, study
from showwork.engine import run
from showwork.evidence import Evidence
from showwork.freeze import NotFrozen
from showwork.review import review_money
from showwork.rules import load_rules, with_changes
from showwork.types import CURRENCIES, FACTORS, Gate, Market, Votes

RULES = load_rules()
START = date(2012, 1, 2)


@pytest.fixture(scope="module")
def small_study():
    """Sixty made-up days with random prices and random votes."""
    return make_study(trading=True)


def make_study(trading):
    rng = np.random.default_rng(5)
    dates = tuple(START + timedelta(days=i) for i in range(60))
    moves = rng.normal(0, 0.004, (60, len(CURRENCIES)))
    price = np.exp(np.cumsum(moves, axis=0))
    blank = np.zeros_like(price)
    market = Market(dates, price, blank + 1, np.ones(60), *[blank] * 6)
    vote = rng.integers(-1, 2, (60, len(CURRENCIES), len(FACTORS))).astype(np.int8)
    if not trading:
        vote[:] = 0
    votes = Votes(vote, vote.astype(float))
    result = run(market, votes, RULES, dates[0], dates[-1], keep_decisions=True)
    factors = [
        {"factor": f, "name": f.title(), "removal_lift": 0.001, "removal_low": -0.01,
         "removal_high": 0.01, "fair_share": 0.0, "fakes_beaten": 5, "fakes": 9, "p_holm": 1.0,
         "next_step": "Watch", "best_year": 2012, "best_year_share": None,
         "verdict": "Can't tell"}
        for f in FACTORS
    ]  # fmt: skip
    curve = [1000.0 * day for day in range(60)]
    lineup = [
        {"factor": f, "dates": [d.isoformat() for d in dates], "curves": [curve] * 6,
         "real_index": 2, "all_fakes": [0.1]}
        for f in FACTORS
    ]  # fmt: skip
    evidence = Evidence(factors, lineup, {}, -0.001, 0.001, 0.5)
    checks = [{"multiple": k, "total_return": 0.01 - k / 100} for k in range(4)]
    few = {"evidence.min_shift": 9, "evidence.fakes": 20, "evidence.bootstrap_draws": 99}
    money = review_money(
        market, votes, result, with_changes(RULES, **few), dates[0], dates[-1], workers=1
    )
    return study.Study(
        "development", dates[0], dates[-1], market, votes, result, result, result, result,
        checks, -0.001, 0.001, evidence, {"fans": {}, "misreadings": [], "system": None},
        money,
    )  # fmt: skip


def test_page_files_agree_with_the_replay(small_study, tmp_path):
    export.export_period(small_study, RULES, tmp_path)
    folder = tmp_path / "development"
    facts = json.loads((folder / "summary.json").read_text())
    equity = small_study.result.equity
    assert facts["total_return"] == pytest.approx(equity[-1] / equity[0] - 1)
    trades = json.loads((folder / "trades.json").read_text())
    assert sum(t["net_pnl"] for t in trades) == pytest.approx(equity[-1] - equity[0], abs=1)
    months = json.loads((folder / "months.json").read_text())
    linked = np.prod([1 + m["return"] for m in months])
    assert linked == pytest.approx(equity[-1] / equity[0], abs=1e-4)


def test_every_day_lists_nine_decisions_and_the_last_ones_hide_the_future(small_study):
    years = export.days(small_study, RULES)
    days = years["2012"]
    assert all(len(day["currencies"]) == len(CURRENCIES) for day in days.values())
    dates = [d.isoformat() for d in small_study.result.dates]
    assert days[dates[-export.AHEAD - 1]]["currencies"][0]["next_20"] is not None
    assert days[dates[-export.AHEAD]]["currencies"][0]["next_20"] is None


def test_next_move_is_the_price_twenty_fixings_later(small_study):
    price = small_study.market.price
    first = export.days(small_study, RULES)["2012"][START.isoformat()]["currencies"][3]
    assert first["next_20"] == pytest.approx(price[20, 3] / price[0, 3] - 1, abs=1e-4)


def test_financing_matches_the_exposure_held_each_night(small_study):
    # Both rates are 1%, so all interest in the ledger is the markup.
    paid = -small_study.result.carry_pnl.sum()
    assert paid > 0
    assert export.financing(small_study, RULES) == pytest.approx(paid)


def test_claims_follow_the_numbers(small_study):
    passed = {claim["id"]: claim["passed"] for claim in export.claims(small_study, RULES)}
    assert passed[1] is False  # the likely range reaches below zero
    assert passed[2] is False
    assert passed[5] is False  # -1% at twice the cost


def test_an_oversized_order_is_reported(small_study):
    decisions = list(small_study.result.decisions)
    i = next(i for i, d in enumerate(decisions) if d.order == "open")
    decisions[i] = replace(decisions[i], stress_loss=0.03)
    broken = replace(small_study.result, decisions=tuple(decisions))
    study.check_limits(small_study.result, RULES)
    with pytest.raises(study.LimitBroken, match=decisions[i].currency):
        study.check_limits(broken, RULES)


def rough_ride(seed, size=0.03):
    """Random votes on wild prices with large positions, so every pause has a chance to start."""
    rng = np.random.default_rng(seed)
    dates = tuple(START + timedelta(days=i) for i in range(400))
    price = np.exp(np.cumsum(rng.normal(0, size, (400, len(CURRENCIES))), axis=0))
    blank = np.zeros_like(price)
    market = Market(dates, price, blank, np.zeros(400), *[blank] * 6)
    vote = rng.integers(-1, 2, (400, len(CURRENCIES), len(FACTORS))).astype(np.int8)
    rules = with_changes(RULES, **{"sizing.planned_loss": 0.05, "sizing.stress_loss": 0.05})
    votes = Votes(vote, vote.astype(float))
    result = run(market, votes, rules, dates[0], dates[-1], keep_decisions=True)
    return study.Replay("final", dates[0], dates[-1], market, votes, result), rules


def test_pauses_found_from_balances_match_the_engine_on_rough_rides():
    seen = {name: 0 for name in ("daily", "monthly", "drawdown", "retired")}
    for seed in range(40):
        replay, rules = rough_ride(seed)
        result = replay.result
        study.check_limits(result, rules)
        for name, days in study.find_pauses(result, rules).items():
            seen[name] += bool(days)
        # The engine names the pause when it refuses an order. Those days must be ours too.
        pauses = study.find_pauses(result, rules)
        for gate, name in (
            (Gate.DAILY_LOSS, "daily"),
            (Gate.MONTHLY_LOSS, "monthly"),
            (Gate.DRAWDOWN_PAUSE, "drawdown"),
            (Gate.RETIRED, "retired"),
        ):
            assert {d.day for d in result.decisions if d.gate == gate} <= pauses[name]
    assert min(seen.values()) > 5  # each kind of pause really happened


def with_balances(result, falls):
    """The same decisions beside made-up balances: a list of (row, share of the start)."""
    equity = np.full(len(result.dates), 1_000_000.0)
    for row, share in falls:
        equity[row:] = 1_000_000 * share
    return replace(result, equity=equity)


@pytest.mark.parametrize(
    ("falls", "name"),
    [([(1, 0.98)], "daily"), ([(1, 0.99), (2, 0.98), (3, 0.97), (4, 0.96), (5, 0.95)], "monthly")],
)
def test_an_opening_in_a_pause_is_reported(small_study, falls, name):
    quiet = with_balances(small_study.result, falls)
    paused = min(study.find_pauses(quiet, RULES)[name])
    decisions = [replace(d, order="none") for d in quiet.decisions]
    study.check_limits(replace(quiet, decisions=tuple(decisions)), RULES)
    i = next(i for i, d in enumerate(decisions) if d.day == paused)
    decisions[i] = replace(
        decisions[i], order="open", gate=Gate.OK, planned_loss=0, stress_loss=0, weight=0.1
    )
    with pytest.raises(study.LimitBroken, match=f"opened in a {name} pause"):
        study.check_limits(replace(quiet, decisions=tuple(decisions)), RULES)


def test_a_drawdown_pause_of_the_wrong_length_is_reported():
    replay, rules = next(
        ride for ride in map(rough_ride, range(40)) if (ride[0].result.size_factor == 0).any()
    )
    result = replay.result
    size = result.size_factor.copy()
    size[np.argmax(size == 0)] = 1.0  # the pause now starts a day late
    with pytest.raises(study.LimitBroken, match="wrong day"):
        study.check_limits(replace(result, size_factor=size), rules)


def test_claim_three_names_the_limits_that_never_acted(small_study):
    counts = study.count_limits(small_study.result, RULES)
    assert counts["stops"] == sum(t.exit_reason == "stop" for t in small_study.result.trades)
    nothing = export.limits_detail(dict.fromkeys(counts, 0))
    assert "In this period" not in nothing
    assert "not tested here: the stop, the wait after a stop" in nothing
    everything = export.limits_detail(dict.fromkeys(counts, 1))
    assert "Never needed" not in everything
    assert "the daily loss limit was reached on 1 day and refused 1 order," in everything


def test_report_states_a_loss_as_a_loss(small_study, tmp_path):
    loser = replace(small_study.result, equity=np.linspace(1_000_000, 900_000, 60))
    text = report.write_report(replace(small_study, result=loser), RULES, tmp_path).read_text()
    assert "The system lost 10.0% in total" in text


def test_dollars_puts_the_sign_first():
    values = (-1500, 20, None, -0.2, -0.0)
    assert [report.dollars(v) for v in values] == ["-$1,500", "$20", "none", "$0", "$0"]


def test_money_file_and_report_agree_with_the_ledger(small_study, tmp_path):
    export.export_period(small_study, RULES, tmp_path)
    bridge = json.loads((tmp_path / "development" / "money.json").read_text())["bridge"]
    facts = json.loads((tmp_path / "development" / "summary.json").read_text())
    assert bridge["net"] == pytest.approx(facts["end_balance"] - facts["start_balance"], abs=0.01)
    assert -bridge["costs"] == pytest.approx(facts["costs"], abs=0.01)
    assert -bridge["markup"] == pytest.approx(facts["financing"], abs=0.01)
    text = report.write_report(small_study, RULES, tmp_path).read_text()
    assert f"| Net result | {report.dollars(bridge['net'])} |" in text


def test_report_and_page_files_survive_a_period_without_trades(tmp_path):
    empty = make_study(trading=False)
    export.export_period(empty, RULES, tmp_path)
    text = report.write_report(empty, RULES, tmp_path).read_text()
    assert "No money moved. The system never traded." in text
    assert "There were no stormy days, so Storm never voted." in text
    assert "nan" not in text.lower().replace("financ", "")
    assert "-$0" not in text


@pytest.mark.parametrize(
    "command", [["explain", "2020-03-18", "AUD"], ["verify", "--period", "final"]]
)
def test_final_days_stay_closed_before_the_final_test(monkeypatch, command):
    monkeypatch.setattr(study, "load_market", lambda *args, **options: pytest.fail("It opened."))
    monkeypatch.setattr(study, "final_is_done", lambda root: False)
    monkeypatch.setattr("sys.argv", ["showwork", *command])
    with pytest.raises(SystemExit, match="stay closed"):
        cli.main()


def test_the_loader_itself_refuses_locked_years_without_a_freeze(monkeypatch):
    def refuse(root):
        raise NotFrozen("Missing freeze.json")

    monkeypatch.setattr(data, "check_freeze", refuse)
    with pytest.raises(NotFrozen):
        data.load_market(RULES, final=True)


def test_yearly_fall_counts_from_the_balance_before_new_year(small_study):
    dates = (date(2012, 12, 31), date(2013, 1, 1), date(2013, 1, 2))
    result = replace(small_study.result, dates=dates, equity=np.array([100.0, 95.0, 96.0]),
        price_pnl=np.zeros(3), carry_pnl=np.zeros(3), costs=np.zeros(3), trades=())  # fmt: skip
    assert metrics.yearly_table(dates, result)[1]["largest_drawdown"] == pytest.approx(-0.05)


def test_worst_loss_is_compared_with_that_trades_own_plan(small_study):
    trade = replace(small_study.result.trades[0], net_pnl=-3000.0, planned_loss=1000.0)
    study_with_one = replace(small_study, result=replace(small_study.result, trades=(trade,)))
    assert export.summary(study_with_one, RULES)["worst_loss_against_plan"] == pytest.approx(3)


def test_lineup_curves_are_shares_of_the_starting_balance(small_study):
    entry = export.lineup(small_study)[0]
    assert entry["curves"][0][-1] == pytest.approx(0.059)  # $59,000 on $1,000,000


def test_balance_curves_start_on_the_first_day(small_study):
    curves = export.equity(small_study)
    assert curves["dates"][0] == START.isoformat()
    assert curves["system"][0] == 1_000_000


@pytest.mark.parametrize(
    "done, periods", [(False, ["development"]), (True, ["development", "final"])]
)
def test_index_lists_the_final_period_only_after_the_final_test(
    monkeypatch, tmp_path, done, periods
):
    for period in ("development", "final"):
        (tmp_path / period).mkdir()
        (tmp_path / period / "summary.json").write_text("{}")
    monkeypatch.setattr(export, "final_is_done", lambda root: done)
    export.export_index(RULES, tmp_path)
    assert json.loads((tmp_path / "index.json").read_text())["periods"] == periods
