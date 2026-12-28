import json

import numpy as np
import pytest

from afterwards import LABEL, tuning, whatif
from afterwards.tuning import KNOBS, OTHER_SETS, link, mixes, outcome, place, replay_batch
from showwork.data import load_market
from showwork.export import WEB_DATA
from showwork.rules import RULES_FILE, load_rules

RULES = load_rules()
SAVED = json.loads((WEB_DATA / "tuning.json").read_text(encoding="utf-8"))


def published(period):
    return json.loads((WEB_DATA / period / "summary.json").read_text(encoding="utf-8"))


def test_mixes_count_like_a_number_with_the_last_setting_fastest():
    assert mixes({"a": [1, 2], "b": [5, 6]}) == [
        {"a": 1, "b": 5},
        {"a": 1, "b": 6},
        {"a": 2, "b": 5},
        {"a": 2, "b": 6},
    ]


def test_place_and_link_worked_out_by_hand():
    assert [place(np.array([5, 9, 5, 1]), v) for v in (9, 5, 1)] == [1, 2, 4]
    assert link(np.array([1, 2, 3]), np.array([10, 20, 90])) == pytest.approx(1)
    assert link(np.array([1, 2, 3]), np.array([3, 2, 1])) == pytest.approx(-1)
    # Order 1 2 3 4 against 2 1 4 3. Each place is out by 1: 1 - 6 * 4 / (4 * 15) = 0.6.
    assert link(np.array([1, 2, 3, 4]), np.array([20, 10, 40, 30])) == pytest.approx(0.6)
    # The two equal values share place 1.5: 1.5 / sqrt(1.5 * 2) = 0.866.
    assert link(np.array([7, 7, 9]), np.array([1, 2, 3])) == pytest.approx(0.75**0.5)


def test_outcome_follows_the_best_practice_mix():
    practice = np.array([0.01, 0.20, -0.05])
    final = np.array([0.03, -0.10, 0.04])
    found = outcome(practice, final)
    assert (found["mixes"], found["best_practice"], found["its_final"]) == (3, 0.2, -0.1)
    assert (found["its_place"], found["top_ten_lost"]) == (3, 1)


def test_our_mix_replays_to_the_published_results():
    number = SAVED["ours"]
    mix = mixes(KNOBS)[number]
    for name, value in mix.items():
        assert whatif.our_value(RULES, name) == value
    ((_, row),) = replay_batch([(number, mix)], load_market(RULES, final=True), RULES)
    for period, trades, (total, count, fall) in zip(tuning.PERIODS, (568, 382), row, strict=True):
        assert total == pytest.approx(published(period)["total_return"], abs=1e-9)
        assert fall == pytest.approx(published(period)["largest_drawdown"], abs=1e-9)
        assert count == trades
        assert SAVED[period]["returns"][number] == round(total, 5)
        assert SAVED[period]["trades"][number] == trades
        assert SAVED[period]["falls"][number] == round(fall, 5)


def test_the_other_sets_contain_our_rules_too():
    for choices in OTHER_SETS.values():
        assert all(whatif.our_value(RULES, name) in values for name, values in choices.items())


def test_the_saved_file_is_complete_and_holds_the_numbers_we_quote():
    assert SAVED["label"] == LABEL
    assert [(knob["setting"], knob["values"]) for knob in SAVED["knobs"]] == list(KNOBS.items())
    practice, final = (np.array(SAVED[period]["returns"]) for period in tuning.PERIODS)
    for period in tuning.PERIODS:
        assert {len(SAVED[period][key]) for key in ("returns", "trades", "falls")} == {729}
    assert SAVED["outcome"] == outcome(practice, final)
    assert SAVED["outcome"]["its_place"] == 696
    assert SAVED["outcome"]["top_ten_lost"] == 10
    ours = SAVED["ours"]
    assert (place(practice, practice[ours]), place(final, final[ours])) == (475, 13)
    assert [other["mixes"] for other in SAVED["other_sets"]] == [405, 36]


def test_try_prints_before_and_after_and_leaves_the_rules_alone():
    before = RULES_FILE.read_bytes()
    text = whatif.try_changes(["decision.enter_votes=3"])
    assert RULES_FILE.read_bytes() == before
    assert "decision.enter_votes: 2 -> 3" in text
    rows = {line[:14].strip(): line[14:].split() for line in text.splitlines()}
    assert rows["Total return"] == ["-7.3%", "-3.0%"]
    assert rows["Trades"] == ["568", "82"]
    assert rows["Win rate"][0] == "38%"
    # Three votes and everything else ours is the mix right after ours on the page.
    returns = SAVED["development"]["returns"]
    as_good = sum(value >= returns[SAVED["ours"] + 1] for value in returns)
    assert f"{as_good} of the 729 mixes" in text


def test_try_reads_values_as_rules_toml_writes_them():
    assert whatif.read_change(RULES, "trend.lookbacks=[10, 42]") == ("trend.lookbacks", [10, 42])
    assert whatif.read_change(RULES, "carry.min_gap_pct = 1") == ("carry.min_gap_pct", 1)


@pytest.mark.parametrize(
    "text, message",
    [
        ("decision.enter_vote=3", "no setting called decision.enter_vote"),
        ("decision.enter_votes.more=3", "no setting called"),
        ("decision.enter_votes", "the way rules.toml does. Ours is 2"),
        ("decision.enter_votes=2.5", "the way rules.toml does"),
        ("trend.lookbacks=21", "the way rules.toml does"),
        ("trend.lookbacks=['a']", "the way rules.toml does"),
        ("decision=3", "the way rules.toml does"),
        ("periods.development_end=2026-12-24", "practice only"),
        ("sizing.vol_half_lives=[0]", "cannot trade with that value"),
    ],
)
def test_try_refuses_what_it_cannot_do(text, message):
    with pytest.raises((LookupError, ValueError), match=message):
        whatif.try_changes([text])


def test_try_needs_a_change():
    with pytest.raises(ValueError, match="name a change"):
        whatif.try_changes([])
