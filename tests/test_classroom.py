import json
from itertools import combinations

import numpy as np
import pytest

from showwork import cli, export
from showwork.classroom import (
    CLASSES,
    PUPILS,
    fake_gaps,
    false_success,
    gap,
    invent,
    judge,
    refusal,
    run_classroom,
    run_example,
    share,
)


@pytest.fixture(scope="module")
def whole():
    return run_classroom()


def test_gap_and_rank_worked_by_hand():
    # Classes grew 4, 8, 2 and 4 points. The first two joined: (4+8)/2 - (2+4)/2 = 3.
    growth = np.array([4.0, 8.0, 2.0, 4.0])
    joined = np.array([True, True, False, False])
    assert gap(growth, joined) == 3
    # The six ways to choose two classes give 3, -3, -1, 1, 3 and -3.
    fakes = fake_gaps(growth, joined, np.random.default_rng(1), 999)
    assert set(fakes) == {-3, -1, 1, 3}
    answer = judge(growth, joined, np.random.default_rng(1))
    # Two of the six ways tie with the real gap. Ties count against the programme.
    ties = int((fakes == 3).sum())
    assert answer["fakes_beaten"] == 999 - ties
    assert answer["p"] == (1 + ties) / 1000
    assert answer["p"] == pytest.approx(1 / 3, abs=0.05)
    assert answer["verdict"] == "Can't tell"


def test_a_fake_moves_labels_and_never_scores_or_the_number_who_joined():
    growth = np.array([1.0, 10.0, 100.0, 1000.0])
    joined = np.array([True, False, False, False])
    # One label among four classes: only these four gaps exist.
    allowed = {gap(growth, np.arange(4) == i) for i in range(4)}
    assert set(fake_gaps(growth, joined, np.random.default_rng(2), 200)) == allowed


def test_class_averages_give_the_same_gap_as_the_pupils():
    growth, joined = invent(np.random.default_rng(3), effect=0, joining=8)
    by_pupil = gap(growth.ravel(), np.repeat(joined, PUPILS))
    assert gap(growth.mean(axis=1), joined) == pytest.approx(by_pupil)


def test_effect_is_added_only_to_classes_that_joined():
    plain, joined = invent(np.random.default_rng(4), effect=0, joining=8)
    helped, same = invent(np.random.default_rng(4), effect=5, joining=8)
    assert (joined == same).all() and joined.sum() == 8
    assert (helped - plain == 5 * joined[:, None]).all()


@pytest.mark.parametrize(
    "joining, words",
    [
        (16, "Every class joined"),
        (0, "No class joined"),
        (1, "Only one class joined"),
        (15, "Only one class went without"),
    ],
)
def test_an_unfair_comparison_never_gets_a_verdict(joining, words):
    for seed in range(50):
        answer = run_example("x", seed, effect=20, joining=joining)
        assert answer["verdict"] is None
        assert answer["reason"].startswith(words)
        assert not {"gap", "p", "fakes", "fakes_beaten"} & set(answer)


def test_two_classes_on_each_side_are_enough_to_ask():
    assert refusal(np.array([True, True, False, False])) == ""


def test_a_useless_programme_passes_about_one_time_in_twenty():
    wins = 0
    for seed in range(1000):
        rng = np.random.default_rng(seed)
        growth, joined = invent(rng, effect=0, joining=8)
        answer = judge(growth.mean(axis=1), joined, rng, 199)
        wins += answer["verdict"] == "Better than luck"
    assert wins / 1000 <= 0.05 + 3 * (0.05 * 0.95 / 1000) ** 0.5


def test_shuffling_pupils_calls_luck_a_success_far_more_often(whole):
    trap = whole["trap"]
    assert trap["worlds"] == 2000
    assert trap["by_class"]["low"] <= 0.05 <= trap["by_class"]["high"]
    assert trap["by_pupil"]["low"] > 2 * trap["by_class"]["high"]


def test_share_worked_by_hand():
    # 20 of 100: 0.2, plus or minus 1.96 * sqrt(0.2 * 0.8 / 100) = 0.0784.
    assert share(20, 100) == pytest.approx({"rate": 0.2, "low": 0.1216, "high": 0.2784})


def test_same_seed_same_answer():
    assert run_example("x", 5, 0, 8) == run_example("x", 5, 0, 8)
    assert run_example("x", 5, 0, 8) != run_example("x", 6, 0, 8)
    assert false_success(worlds=20) == false_success(worlds=20)


def test_the_three_published_answers(whole):
    reading, maths, timetable = whole["examples"]
    assert (reading["gap"], reading["fakes_beaten"], reading["p"]) == (2.46, 897, 0.103)
    assert reading["verdict"] == "Can't tell"
    assert (maths["gap"], maths["fakes_beaten"], maths["p"]) == (5.195, 996, 0.004)
    assert maths["verdict"] == "Better than luck"
    assert timetable["verdict"] is None
    for example in whole["examples"]:
        assert [c["name"] for c in example["classes"]] == CLASSES


def test_the_file_and_the_command(whole, tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(export, "run_classroom", lambda: whole)
    export.export_classroom(tmp_path)
    assert json.loads((tmp_path / "classroom.json").read_text(encoding="utf-8")) == whole

    monkeypatch.setattr(cli, "export_classroom", lambda: whole)
    cli.classroom({}, None)
    printed = capsys.readouterr().out
    assert "Reading club: Can't tell" in printed
    assert "Maths games: Better than luck" in printed
    assert "New timetable: No verdict" in printed
    assert "likely range" in printed


def test_the_card_game_in_the_lesson_plan():
    new, old = [16, 19, 14, 18, 15], [11, 13, 17, 10, 12]
    # 82 / 5 - 63 / 5 = 3.8. The ten cards add up to 145.
    assert sum(new) == 82 and sum(old) == 63
    deals = [sum(hand) for hand in combinations(new + old, 5)]
    assert len(deals) == 252
    assert sum(hand - (145 - hand) >= 82 - 63 for hand in deals) == 7
