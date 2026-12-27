"""Change the page's files in every way a person might, and check that each change is named."""

import json

import pytest

from showwork import cli, export, study
from showwork.rules import load_rules
from showwork.verify import differences, expected_files

RULES = load_rules()


@pytest.fixture(scope="module")
def replay():
    return study.replay_period(RULES, "development")


@pytest.fixture(scope="module")
def expected(replay):
    """Two of the twelve years are enough here, and quicker."""
    files = expected_files(replay, RULES)
    years = ("days/2008.json", "days/2010.json")
    return {k: v for k, v in files.items() if not k.startswith("days/") or k in years}


@pytest.fixture(scope="module")
def written(expected, tmp_path_factory):
    folder = tmp_path_factory.mktemp("page") / "development"
    for name, content in expected.items():
        export.write_json(folder / name, content)
    return folder


def spoil(written, name, change):
    """Edit one file, check it, and put it back."""

    class Edit:
        def __enter__(self):
            self.path = written / name
            self.before = self.path.read_text(encoding="utf-8")
            content = json.loads(self.before)
            change(content)
            self.path.write_text(json.dumps(content), encoding="utf-8")

        def __exit__(self, *_):
            self.path.write_text(self.before, encoding="utf-8")

    return Edit()


def day_row(content, day="2008-10-08", currency="AUD"):
    return next(row for row in content[day]["currencies"] if row["currency"] == currency)


def test_untouched_files_match(expected, written):
    assert differences(expected, written) == []


@pytest.mark.parametrize(
    ("name", "change", "lines"),
    [
        (
            "days/2008.json",
            lambda c: day_row(c).update(action="BUY"),
            ["2008-10-08 AUD action: file says BUY, replay says STAY OUT"],
        ),
        (
            "days/2008.json",
            lambda c: day_row(c)["votes"].__setitem__(1, 0),
            ["2008-10-08 AUD carry vote: file says 0, replay says 1"],
        ),
        (
            "days/2008.json",
            lambda c: c["2008-10-08"]["currencies"].remove(day_row(c)),
            ["2008-10-08 AUD: missing from days/2008.json"],
        ),
        (
            "days/2008.json",
            lambda c: c["2008-10-08"]["currencies"].append(day_row(c)),
            ["2008-10-08 AUD (repeated): in days/2008.json, but not in the replay"],
        ),
        (
            "days/2008.json",
            lambda c: c["2008-10-08"].update(equity=2_000_000),
            ["2008-10-08 account equity: file says 2000000, replay says "],
        ),
        (
            "days/2008.json",
            lambda c: day_row(c).update(note="very wise"),
            ["2008-10-08 AUD note: file says very wise, replay says nothing"],
        ),
        (
            "days/2008.json",
            lambda c: day_row(c).pop("flip"),
            ["2008-10-08 AUD flip: file says nothing, replay says If "],
        ),
        (
            "days.json",
            lambda c: c["dates"].remove("2008-10-08"),
            ["2008-10-08 in the list of days: missing from days.json"],
        ),
        (
            "trades.json",
            lambda c: c[0].update(net_pnl=1.0),
            ["CAD trade opened 2005-01-21 net pnl: file says 1.0, replay says -1340.11"],
        ),
        (
            "trades.json",
            lambda c: c.pop(0),
            ["CAD trade opened 2005-01-21: missing from trades.json"],
        ),
        (
            "trades.json",
            lambda c: c.append({**c[0], "opened": "2005-01-22"}),
            ["CAD trade opened 2005-01-22: in trades.json, but not in the replay"],
        ),
        (
            "equity.json",
            lambda c: c["system"].__setitem__(-1, 1_100_000),
            ["2016-12-30 chart balance: file says 1100000, replay says 927042.0"],
        ),
        (
            "months.json",
            lambda c: c[0].update(hit=True, **{"return": 0.05}),
            ["2005-01 month return: file says 0.05, ", "2005-01 month hit: file says True, "],
        ),
        (
            "stories.json",
            lambda c: c[0]["bill"][3].update(amount=0),
            ["2016-06-20-GBP story bill 4 amount: file says 0, replay says -22.85"],
        ),
        (
            "summary.json",
            lambda c: c.update(end_balance=1_034_000),
            ["Summary end balance: file says 1034000, replay says 927042.35"],
        ),
    ],
)
def test_each_change_is_named(expected, written, name, change, lines):
    with spoil(written, name, change):
        found = differences(expected, written)
    assert len(found) == len(lines)
    for line, expected in zip(found, lines, strict=True):
        assert line.startswith(expected)


def test_missing_broken_and_extra_files_are_named(expected, written):
    folder = written
    trades = (folder / "trades.json").read_text(encoding="utf-8")
    year = (folder / "days/2010.json").read_text(encoding="utf-8")
    try:
        (folder / "trades.json").write_text("[{", encoding="utf-8")
        (folder / "days/2010.json").unlink()
        (folder / "days/2017.json").write_text("{}", encoding="utf-8")
        assert differences(expected, written) == [
            "days/2010.json: this file is missing",
            "trades.json: this is not valid JSON",
            "days/2017.json: the replay has no such year",
        ]
        (folder / "trades.json").write_text("[1]", encoding="utf-8")
        assert "trades.json: this does not have the shape in docs/WEB_DATA.md" in differences(
            expected, written
        )
    finally:
        (folder / "trades.json").write_text(trades, encoding="utf-8")
        (folder / "days/2010.json").write_text(year, encoding="utf-8")
        (folder / "days/2017.json").unlink()


def test_the_command_stops_with_an_error_only_when_something_differs(
    replay, expected, written, monkeypatch, capsys
):
    monkeypatch.setattr(cli, "replay_period", lambda rules, period: replay)
    monkeypatch.setattr(cli, "expected_files", lambda *_: expected)
    monkeypatch.setattr(cli, "WEB_DATA", written.parent)
    monkeypatch.setattr("sys.argv", ["showwork", "verify"])
    cli.main()
    assert "match all of them" in capsys.readouterr().out
    with (
        spoil(written, "days/2008.json", lambda c: day_row(c).update(action="BUY")),
        pytest.raises(SystemExit, match="differ from the replay in 1 place"),
    ):
        cli.main()
    assert "file says BUY, replay says STAY OUT" in capsys.readouterr().out


def test_nothing_to_check_yet(expected, tmp_path):
    with pytest.raises(FileNotFoundError, match="Run a backtest first"):
        differences(expected, tmp_path / "none")


def test_the_final_period_needs_an_intact_freeze_even_after_the_receipt(monkeypatch, tmp_path):
    receipt = tmp_path / "final_receipt.json"
    receipt.write_text("{}")

    def changed(_root):
        raise RuntimeError("Files changed since the freeze")

    monkeypatch.setattr(study, "RECEIPT", receipt)
    monkeypatch.setattr(study, "check_freeze", changed)
    monkeypatch.setattr(study, "load_market", lambda *args, **options: pytest.fail("It opened."))
    with pytest.raises(RuntimeError, match="since the freeze"):
        study.replay_period(RULES, "final")
