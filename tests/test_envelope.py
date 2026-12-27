import numpy as np
import pytest

from showwork.envelope import fans, make_paths, misreadings, next_step, reading
from showwork.rules import load_rules

RULES = load_rules()
DAILY = np.random.default_rng(1).normal(0.0002, 0.0018, 1500)


@pytest.mark.parametrize(
    "low, high, money, aim",
    [
        (0.001, 0.02, "It made money, more than luck explains.", "The target is ruled out."),
        (-0.02, -0.001, "It lost money, more than luck explains.", "The target is ruled out."),
        (0.0, 0.0396, "We can't tell whether it makes money.", "The target is still possible."),
        (0.04, 0.06, "It made money, more than luck explains.", "It beat the target."),
    ],
)
def test_reading_at_the_edges(low, high, money, aim):
    assert reading(low, high, RULES) == [money, aim]


def test_made_up_futures_have_the_average_we_asked_for():
    ends = make_paths(DAILY, 0.03, 2520, RULES)[:, -1] / 10
    assert ends.mean() == pytest.approx(0.03, abs=4 * ends.std() / np.sqrt(len(ends)))


def test_no_skill_is_called_a_success_about_one_time_in_forty():
    rows = {row["world"]: row for row in misreadings(DAILY, 2520, RULES)}
    assert rows["no skill"]["made_money"] == pytest.approx(0.025, abs=0.01)
    assert rows["exactly on target"]["made_money"] > 0.95


def test_a_shorter_test_sees_the_start_of_the_same_fan():
    long, short = fans(DAILY, 500, RULES), fans(DAILY, 250, RULES)
    assert long["no_skill"]["low"][:49] == short["no_skill"]["low"][:49]
    assert len(long["years"]) == len(long["on_target"]["high"]) == 100
    assert long["years"][-1] == pytest.approx(500 / 252, abs=0.001)


@pytest.mark.parametrize(
    "verdict, share, step",
    [
        ("Better than luck", 0.01, "Advance"),
        ("Better than luck", -0.01, "Watch"),
        ("Can't tell", -0.01, "Watch"),
        ("No better than luck", 0.0, "Retire"),
        ("No better than luck", 0.01, "Watch"),
    ],
)
def test_next_step(verdict, share, step):
    assert next_step(verdict, share) == step
