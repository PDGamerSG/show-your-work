import json
from datetime import date
from pathlib import Path

import numpy as np
import pytest

from lab import families, kit
from lab.families import held, looks, trailing_mean
from lab.signals import Bench
from showwork import data as project_data
from showwork import study as project_study
from showwork.engine import prepare
from showwork.export import WEB_DATA
from showwork.rules import ROOT, load_rules
from showwork.types import CURRENCIES

RULES = load_rules()
STALE = RULES["decision"]["max_stale_days"]
EXAMPLES = ROOT / "examples" / "rules"
GUIDE = (ROOT / "docs" / "ADD_A_RULE.md").read_text(encoding="utf-8")
START = 'import numpy as np\nNAME = "Test"\nIDEA = "A test."\n'


@pytest.fixture(scope="module")
def bench():
    market = kit.locked(project_data.load_market(RULES))
    return Bench(RULES, market, prepare(market, RULES))


@pytest.fixture
def quick(monkeypatch, tmp_path):
    """Fewer dates and fakes, one process, and a count file of its own."""
    monkeypatch.setattr(kit, "CUTS", 3)
    monkeypatch.setattr(kit, "FAKES", 3)
    monkeypatch.setattr(kit, "WORKERS", 1)
    monkeypatch.setattr(kit, "TRIES", tmp_path / ".lab" / "tries.json")
    return kit.TRIES


@pytest.fixture
def write(tmp_path):
    def file(body: str, start: str = START) -> Path:
        path = tmp_path / "rule.py"
        path.write_text(start + body, encoding="utf-8")
        return path

    return file


def answers(bench, path, days=None):
    """The signals of a rule file in the practice years, or on their first days."""
    rows = bench.rows("development")
    asked = range(rows.start, rows.start + days if days else rows.stop)
    rule = kit.load(path, bench.market)
    net, _ = kit.ask(rule, bench.market, STALE, asked)
    return rule, net, asked


def peek(bench, path):
    """The real check, at the real dates."""
    rows = bench.rows("development")
    rule, net, asked = answers(bench, path)
    return kit.check_peeking(rule, bench.market, STALE, net, asked, rows)


# What a rule sees


def view_of(*prices, **changes):
    price = np.array(prices, dtype=float)[:, None]
    blank = np.zeros(1, dtype=int)
    given = {"last": blank, "new_week": False, "new_month": False, "month_end": False}
    return kit.View(date(2024, 1, 2), price, price, price, price, **{**given, **changes})


def test_the_helpers_worked_out_by_hand():
    view = view_of(10, 8, 12, 9)
    assert view.average(3) == pytest.approx([29 / 3])
    assert (view.highest(3), view.lowest(3), view.highest(4)) == ([12], [8], [12])
    assert view.change(2) == pytest.approx([1 / 8])
    assert view.moves(2)[:, 0] == pytest.approx([0.5, -0.25])
    assert view.average(2, view.gap * 2) == pytest.approx([21])
    assert view.side(np.array([0.3, -2, 0, np.nan])).tolist() == [1, -1, 0, 0]
    score = [5, 1, np.nan, 3, 2]
    assert view.best_against_worst(score, 1).tolist() == [1, -1, 0, 0, 0]


def test_a_past_that_is_too_short_is_not_known():
    view = view_of(10, 8)
    for found in (view.average(3), view.highest(3), view.change(2), view.moves(2)[0]):
        assert np.isnan(found).all()
    with pytest.raises(ValueError, match="whole number from 1"):
        view.average(0)


def test_no_later_row_is_in_the_memory_behind_a_view(bench):
    market = bench.market
    for t, found in kit.views(market, STALE, range(2000, 2004)):
        for name in ("price", "gap", "real_price", "crowd"):
            table = found[name]
            assert len(table) == t + 1
            assert len(table.base) == len(market.dates)
            assert np.isnan(table.base[t + 1 :]).all()
            with pytest.raises(ValueError, match="read-only"):
                table[0] = 1
        assert np.array_equal(found["price"], market.price[: t + 1])
        assert found["date"] == market.dates[t]


def test_month_ends_come_from_the_calendar_and_match_the_fixings(bench):
    dates = bench.market.dates
    rows = bench.rows("development")
    for t in range(rows.start, rows.stop - 1):
        assert kit.is_month_end(dates[t]) == (dates[t + 1].month != dates[t].month)


# The examples


def test_the_examples_agree_with_the_same_rules_in_the_published_list(bench):
    price, dates = bench.market.price, bench.market.dates
    monthly = looks(dates, families.MONTH)
    gap = families.interest_gap(bench.market, STALE)
    whole = {
        "slow_average": families.side(price - trailing_mean(price, 200)),
        "carry": held(families.best_against_worst(gap, 3), monthly),
    }
    names = {
        "slow_average": "200-day average, checked daily",
        "carry": "Highest interest, 3 against 3",
    }
    saved = json.loads((WEB_DATA / "lab" / "textbook.json").read_text(encoding="utf-8"))
    listed = {rule["name"]: rule["development"] for rule in saved["rules"]}
    rows = bench.rows("development")
    for file, signal in whole.items():
        _, net, _ = answers(bench, EXAMPLES / f"{file}.py")
        assert np.array_equal(net[rows], signal[rows])
        found = kit.measure(bench, net, "development", 1)
        for key in ("total_return", "largest_fall", "trades", "win_rate", "costs"):
            assert found[key] == pytest.approx(listed[names[file]][key]), (file, key)


def test_the_table_in_the_guide_is_what_the_examples_give(bench):
    for file in ("slow_average", "carry", "pause_after_shocks"):
        rule, net, _ = answers(bench, EXAMPLES / f"{file}.py")
        found = kit.measure(bench, net, "development", 1)
        row = (
            f"| `{file}.py` | {kit._percent(found['total_return'])} "
            f"| {kit._percent(found['largest_fall'])} | {found['trades']} "
            f"| {kit._percent(found['twice_the_costs'])} "
            f"| {kit._percent(found['one_fixing_later'])} |"
        )
        assert row in GUIDE, row


def test_the_guide_shows_the_real_output(quick, monkeypatch, capsys):
    monkeypatch.undo()  # all dates and all fakes
    monkeypatch.setattr(kit, "TRIES", quick)
    assert kit.main([str(EXAMPLES / "slow_average.py")]) == 0
    assert capsys.readouterr().out.strip() in GUIDE
    assert (EXAMPLES / "slow_average.py").read_text(encoding="utf-8").strip() in GUIDE


# Peeking


def test_the_cheat_is_caught_and_not_counted(quick, capsys):
    assert kit.main([str(EXAMPLES / "cheat.py")]) == 1
    said = " ".join(capsys.readouterr().err.split())
    assert said.startswith("Stopped: The rule peeks. On 2005-01-03 its signal for EUR was -1")
    assert "it became +1 (buy)" in said
    assert said in " ".join(GUIDE.split())
    assert not quick.exists()


def test_without_the_check_the_cheat_would_look_wonderful(bench):
    _, net, _ = answers(bench, EXAMPLES / "cheat.py")
    found = kit.measure(bench, net, "development", 1)
    assert found["win_rate"] == pytest.approx(0.94, abs=0.005)
    assert "94% of its trades" in GUIDE


def test_a_small_leak_is_caught(bench, write):
    """The average of all years looks harmless, and holds the future."""
    body = """
from showwork.data import load_market
from showwork.rules import load_rules
MIDDLE = load_market(load_rules()).price.mean(axis=0)
def signal(view):
    return view.side(view.price[-1] - MIDDLE)
"""
    with pytest.raises(kit.RuleProblem, match="The rule peeks"):
        peek(bench, write(body))


@pytest.mark.parametrize("where", ["at the top", "inside signal"])
def test_a_leak_through_a_helper_file_is_caught(bench, write, tmp_path, monkeypatch, where):
    """Python keeps an imported file in memory, and with it a table of the real prices."""
    (tmp_path / "my_helper_file.py").write_text(
        "from showwork.data import load_market\nfrom showwork.rules import load_rules\n"
        "MIDDLE = load_market(load_rules()).price.mean(axis=0)\n"
    )
    monkeypatch.syspath_prepend(tmp_path)
    monkeypatch.setattr(kit, "CUTS", 8)
    line = "from my_helper_file import MIDDLE\n"
    body = "    return view.side(view.price[-1] - MIDDLE)\n"
    if where == "at the top":
        rule = write(f"{line}def signal(view):\n{body}")
    else:
        rule = write(f"def signal(view):\n    {line}{body}")
    with pytest.raises(kit.RuleProblem, match="The rule peeks"):
        peek(bench, rule)


def test_a_view_that_holds_one_day_too_many_is_caught(bench, monkeypatch):
    honest = kit.views

    def leaky(market, stale, rows):
        price = market.price
        for t, found in honest(market, stale, rows):
            yield t, {**found, "price": price[: t + 2]}

    monkeypatch.setattr(kit, "CUTS", 8)
    assert peek(bench, EXAMPLES / "slow_average.py") == 8
    monkeypatch.setattr(kit, "views", leaky)
    with pytest.raises(kit.RuleProblem, match="The rule peeks"):
        peek(bench, EXAMPLES / "slow_average.py")


def test_scrambling_changes_every_later_row_and_no_earlier_one(bench):
    market = bench.market
    other = kit.scramble(market, 3000, np.random.default_rng(1))
    for name in ("price", "rate", "usd_rate", "real_rate", "crowd"):
        old, new = getattr(market, name), getattr(other, name)
        assert np.array_equal(old[:3001], new[:3001], equal_nan=True)
        assert not np.array_equal(old[3001], new[3001], equal_nan=True), name


def test_the_loader_is_put_back_after_a_rule(bench, write):
    real = project_data.load_market
    with pytest.raises(kit.RuleProblem, match=r"line 5: ZeroDivisionError"):
        answers(bench, write("def signal(view):\n    return 1 / 0\n"))
    assert project_data.load_market is real
    assert project_study.load_market is real


def test_random_numbers_without_a_seed_are_refused(bench, write, monkeypatch):
    monkeypatch.setattr(kit, "CUTS", 3)
    body = """
def signal(view):
    return RNG.integers(-1, 2, 9)
"""
    with pytest.raises(kit.RuleProblem, match="not steady"):
        peek(bench, write("RNG = np.random.default_rng()" + body))
    assert peek(bench, write("RNG = np.random.default_rng(1)" + body))


def test_our_data_files_are_refused_and_other_files_get_a_note(quick, write, tmp_path, capsys):
    body = "def signal(view):\n    return np.ones(9) if view.new_week else view.last\n"
    raw = ROOT / "data" / "raw" / project_data.PRICES
    assert kit.main([str(write(f"open({str(raw)!r}).close()\n{body}"))]) == 1
    assert "cannot scramble it" in " ".join(capsys.readouterr().err.split())
    own = tmp_path / "oil.csv"
    own.write_text("1")
    assert kit.main([str(write(f"open({str(own)!r}).close()\n{body}"))]) == 0
    assert "oil.csv. The peeking check cannot look inside" in capsys.readouterr().out


# Messages for a file that is not right


@pytest.mark.parametrize(
    ("body", "message"),
    [
        ("return None", "gave nothing"),
        ("return 1", "gave 1. It must give 9 numbers"),
        ("return np.zeros((2, 9))", r"the shape \(2, 9\)"),
        ("return [[1], 2]", "9 numbers"),
        ("return ['buy'] * 9", "not a number"),
        ("return view.price[-1] * np.nan", "gave NaN for EUR"),
        ("return np.full(9, 0.5)", "gave 0.5 for EUR. Use whole numbers"),
        ("return np.full(9, np.inf)", "gave inf for EUR"),
        ("return np.full(9, 2)", "from -1 to 1. For votes from -5 to 5, add"),
        ("return view.prices", "line 5: AttributeError"),
    ],
)
def test_a_wrong_answer_says_what_to_fix(bench, write, body, message):
    with pytest.raises(kit.RuleProblem, match=message) as caught:
        answers(bench, write(f"def signal(view):\n    {body}\n"), days=2)
    assert "2005-01-03" in str(caught.value)


@pytest.mark.parametrize(
    ("start", "body", "message"),
    [
        ("", "", "needs a line like: NAME"),
        ('NAME = "A"\n', "", "needs a line like: IDEA"),
        (START, "", "def signal"),
        (START, "ENTER = 6\ndef signal(view): ...", "ENTER must be"),
        (START, "def signal(view)\n", "cannot read rule.py in line 4: SyntaxError"),
        (START, "import nothing_here\n", "line 4: ModuleNotFoundError"),
    ],
)
def test_a_file_with_a_missing_part_says_what_to_fix(bench, write, start, body, message):
    with pytest.raises(kit.RuleProblem, match=message):
        kit.load(write(body, start), bench.market)


def test_net_votes_use_their_own_entry_level(bench, write):
    body = "ENTER = 3\ndef signal(view):\n    return [2, -3, 5, 0, 0, 0, 0, 0, 0]\n"
    rule, net, _ = answers(bench, write(body), days=40)
    result = kit.replay(bench, net, "development", rule.enter)
    assert {trade.currency for trade in result.trades} == {"JPY", "GBP"}


# Fakes, tries and the final years


def test_our_own_system_gets_its_published_numbers(bench):
    summary = json.loads((WEB_DATA / "development" / "summary.json").read_text(encoding="utf-8"))
    found = kit.measure(bench, bench.net, "development", 2)
    assert found["total_return"] == pytest.approx(summary["total_return"], abs=1e-5)
    assert found["trades"] == summary["trades"]


def test_a_late_signal_moves_by_one_fixing():
    assert kit.one_later(np.array([[1], [0], [-1]])).tolist() == [[0], [1], [0]]


def test_a_signal_that_never_changes_has_no_fakes(bench):
    always = np.ones((len(bench.market.dates), len(CURRENCIES)), dtype=int)
    assert kit.against_fakes(bench, always, "development", 1)["fakes"] == 0


def test_more_tries_make_a_lucky_result_better():
    fakes = {"average": -0.01, "spread": 0.02, "p": 0.1}
    assert kit.lucky(1, fakes) == {"best": -0.01, "chance": 0.1}
    # The middle best of two draws is the 70.7th percentile, 0.5450 spreads above the average.
    assert kit.lucky(2, fakes) == {"best": pytest.approx(0.0009, abs=1e-5), "chance": 0.19}


def test_the_same_signals_count_once_and_the_final_years_stay_closed(
    quick, write, monkeypatch, capsys
):
    def closed(rules):
        raise PermissionError("closed")

    monkeypatch.setattr(kit, "open_bench", closed)
    monkeypatch.setattr(kit, "measure", lambda *_: {})  # only the count matters here
    body = "def signal(view):\n    return view.side(view.change({}))\n"
    for days, count in ((20, 1), (20, 1), (60, 2)):
        path = write(body.format(days))
        assert kit.main([str(path), "--json"]) == 0
        found = json.loads(capsys.readouterr().out)
        assert found["tries"]["count"] == count
        assert list(found["periods"]) == ["development"]

    # Opening them is written down before any final day is read.
    with pytest.raises(PermissionError):
        kit.main([str(path), "--final"])
    assert [len(entry["final"]) for entry in kit.read_tries(quick)] == [0, 1]


def test_the_final_years_come_with_a_note(quick, capsys):
    assert kit.main([str(EXAMPLES / "carry.py"), "--final"]) == 0
    said = capsys.readouterr().out
    assert "Final years, 2017 to 2026" in said
    assert kit.USED_BEFORE in " ".join(said.split())
    saved = json.loads((WEB_DATA / "lab" / "textbook.json").read_text(encoding="utf-8"))
    listed = {rule["name"]: rule["final"] for rule in saved["rules"]}
    ours = listed["Highest interest, 3 against 3"]["total_return"]
    assert f"{ours:+.1%}" in said


def test_a_broken_count_file_stops_the_command(quick, capsys):
    quick.parent.mkdir()
    quick.write_text("{}")
    assert kit.main([str(EXAMPLES / "carry.py"), "--json"]) == 1
    found = json.loads(capsys.readouterr().out)
    assert found["ok"] is False
    assert "is broken" in found["problem"]
