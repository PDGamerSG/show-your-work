import json

import pytest

from afterwards import LABEL, cli, teams
from showwork.export import WEB_DATA
from showwork.rules import load_rules
from showwork.types import FACTORS

RULES = load_rules()


@pytest.fixture(scope="module")
def page():
    return teams.page(RULES)


def test_the_page_file_is_a_fresh_replay_of_every_team(page):
    saved = json.loads((WEB_DATA / "teams.json").read_text(encoding="utf-8"))
    assert saved == {"label": LABEL, **page}
    assert len({tuple(team["factors"]) for team in page["teams"]}) == 2**5


def test_all_five_are_the_published_system(page):
    ours = next(team for team in page["teams"] if team["factors"] == list(FACTORS))
    for period in teams.PERIODS:
        summary = json.loads((WEB_DATA / period / "summary.json").read_text(encoding="utf-8"))
        assert ours[period]["trades"] == summary["trades"]
        assert ours[period]["total_return"] == pytest.approx(summary["total_return"], abs=1e-6)
        assert ours[period]["largest_fall"] == pytest.approx(summary["largest_drawdown"], abs=1e-6)


def test_a_team_that_can_never_agree_never_trades(page):
    """One vote is not enough, and Storm only ever votes against Carry."""
    for period in teams.PERIODS:
        idle = [t["factors"] for t in page["teams"] if t[period]["trades"] == 0]
        assert idle == [[], *[[name] for name in FACTORS], ["carry", "storm"]]


def test_a_shared_file_is_written_once_with_the_label(monkeypatch, tmp_path):
    monkeypatch.setattr(cli, "ROOT", tmp_path)
    monkeypatch.setattr(cli, "WEB_DATA", tmp_path / "data")
    monkeypatch.setattr(cli, "check", lambda root: None)
    monkeypatch.setattr(cli, "SHARED", {"small": lambda rules: {"answer": 1}})
    cli.write(["small"])
    files = [path.relative_to(tmp_path).as_posix() for path in tmp_path.rglob("*.json")]
    assert files == ["data/small.json"]
    assert json.loads((tmp_path / files[0]).read_text()) == {"label": LABEL, "answer": 1}
