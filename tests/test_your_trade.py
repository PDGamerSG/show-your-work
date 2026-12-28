import json

import pytest

from afterwards import LABEL, your_trade
from showwork.export import WEB_DATA
from showwork.rules import load_rules
from showwork.types import CURRENCIES

RULES = load_rules()


@pytest.fixture(scope="module")
def page():
    return your_trade.page(RULES)


def same(a, b):
    """Equal, give or take the last digits, which differ between machines."""
    if isinstance(a, dict):
        return a.keys() == b.keys() and all(same(a[k], b[k]) for k in a)
    if isinstance(a, list):
        return len(a) == len(b) and all(same(x, y) for x, y in zip(a, b, strict=True))
    if isinstance(a, float):
        return a == pytest.approx(b, rel=1e-9, abs=1e-6)
    return a == b


def test_the_page_file_is_fresh(page):
    saved = json.loads((WEB_DATA / "your_trade.json").read_text(encoding="utf-8"))
    assert same(saved, {"label": LABEL, **page})


def test_a_trade_worked_out_by_hand():
    """Normal move 0.5%: the stop is 2.5% away, so 0.5% of a million allows $200,000."""
    path = [0.0, 0.0, 0.0, -0.03, -0.04, *[0.0] * 15]
    trade = your_trade.engine_trade(RULES, "EUR", 1, 0.005, path, None)
    assert trade["size"] == pytest.approx(0.2)
    assert (trade["reason"], trade["closed"]) == ("stop", 5)
    assert trade["planned_loss"] == pytest.approx(5_000)
    assert trade["net"] == pytest.approx(-8_000 - 40 - 38.40)


def test_the_checks_cover_every_currency_side_and_way_out(page):
    seen = {(c["currency"], c["side"]) for c in page["checks"]}
    assert seen == {(currency, side) for currency in CURRENCIES for side in (1, -1)}
    assert {c["reason"] for c in page["checks"]} == {"stop", "votes", "end of test"}


def test_rough_days_move_more_than_calm_ones(page):
    for currency in page["currencies"]:
        moves = currency["moves"]
        assert 0 < moves["calm"] < moves["usual"] < moves["rough"] < currency["jump"]
