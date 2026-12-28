"""The overview's file against the published days, balances and trades."""

import json
from datetime import date
from types import SimpleNamespace

import numpy as np
import pytest

from lab import LABEL, PERIODS
from lab.board import balances_again, fullest, limit_events, orders_of, page, position
from lab.cli import saved as saved_file
from showwork.export import WEB_DATA
from showwork.rules import load_rules
from showwork.types import CURRENCIES, FACTORS, Action, Decision, Gate, Order, Trade

RULES = load_rules()
VOTE = {"+": 1, "-": -1, "0": 0}
DAY = date(2020, 1, 1)


@pytest.fixture(scope="module")
def board():
    return page(RULES)


def saved(name):
    return json.loads((WEB_DATA / name).read_text())


def decision(order, gate=Gate.OK, net=2, weight=0.0):
    votes = tuple(int(np.sign(net)) if i < abs(net) else 0 for i in range(5))
    action = Action.STAY_OUT if not weight else Action.BUY if weight > 0 else Action.SELL
    return Decision(DAY, "EUR", votes, net, action, order, gate, "", weight, 0.0, 0.0)


def test_one_position_by_hand():
    # Sell 1,000 at 2.00 with a stop 10% away, then fall, halve and close.
    days = [date(2020, 1, d) for d in (1, 2, 3, 6)]
    prices = [2.0, 1.9, 1.8, 1.85]
    j = CURRENCIES.index("EUR")

    def column(values):
        return [[value if k == j else 0.0 for k in range(9)] for value in values]

    data = SimpleNamespace(
        price=column(prices),
        change=column([-0.1, -0.1, 0.05]),
        long_carry=None,
        short_carry=column([0.01, 0.01, 0.02]),
        fee=column([0.002] * 4),
    )
    trade = Trade(
        "EUR", -1, days[0], days[3], 2.0, 1.85, 1000, 0, 0, 0, 0, 200.0, "votes", (days[2],)
    )
    row = {day: i for i, day in enumerate(days)}
    entry = position(trade, 0, row, data, np.full(4, 10_000.0))
    # -2 to open. Then +100 and +10 interest. Then the same again, less 1 to sell half.
    assert entry["gain"] == [-2, 108, 217]
    assert entry["held"] == [-20000, -19000, -9000]
    # The stop is at 2.20: 10% above 2.00, 15.79% above 1.90, 22.22% above 1.80.
    assert entry["stop"] == [1000, 1579, 2222]


def test_a_turned_vote_makes_two_orders_and_a_refusal_names_its_rule():
    turned = orders_of(decision(Order.OPEN, Gate.CUT_TO_FIT, -3, -0.1), 1, 0.25)
    assert [(o["kind"], o["side"], o["why"]) for o in turned] == [
        ("close", 1, "votes"),
        ("open", -1, "cut"),
    ]
    assert turned[1]["size"] == 0.1 and turned[1]["wanted"] == 0.25
    no_room = orders_of(decision(Order.CLOSE, Gate.NO_ROOM, -2), 1, 0.25)
    assert [(o["kind"], o["why"]) for o in no_room] == [("close", "votes"), ("refused", "NO_ROOM")]
    stopped = orders_of(decision(Order.CLOSE, Gate.STOP_LOSS), 1, 0.25)
    assert stopped == [{"kind": "close", "side": 1, "why": "stop"}]
    # A pause that closes a position refuses nothing. With nothing open, it refuses the vote.
    closing = orders_of(decision(Order.CLOSE, Gate.DRAWDOWN_PAUSE), 1, 0.25)
    assert [(o["kind"], o["why"]) for o in closing] == [("close", "drawdown")]
    waiting = orders_of(decision(Order.NONE, Gate.DRAWDOWN_PAUSE), 0, 0.25)
    assert [(o["kind"], o["size"]) for o in waiting] == [("refused", 0.0)]
    assert orders_of(decision(Order.HOLD, weight=0.2), 1, 0.25) == []
    assert orders_of(decision(Order.NONE, net=1), 0, 0.25) == []


def test_every_kind_of_limit_is_written_on_the_day_it_starts_and_ends():
    dates = tuple(date(2020, 3, d) for d in range(2, 9))
    equity = 1e6 * np.array([1, 0.98, 0.93, 0.93, 0.95, 0.87, 0.87])
    result = SimpleNamespace(
        dates=dates, equity=equity, size_factor=np.array([1, 1, 0.5, 0.5, 1, 0, 0])
    )
    assert limit_events(result, RULES) == [
        [1, "daily"],
        [2, "half"],
        [2, "daily"],
        [2, "monthly"],
        [4, "full"],
        [5, "paused"],
        [5, "daily"],
    ]


def test_the_opening_day_has_most_positions_then_most_money_then_comes_first():
    held = np.array([[1, 0, 0], [1, -1, 0], [2, -2, 0], [2, -2, 0], [9, 0, 0]])
    assert fullest(np.array([1, 2, 4, 4, 9.0]), held) == 2


@pytest.mark.parametrize("period", PERIODS)
def test_every_day_agrees_with_the_published_days(board, period):
    b = board[period]
    row = {day: i for i, day in enumerate(b["dates"])}
    held = np.zeros((len(row), 9))
    for p in b["positions"]:
        held[p["opened"] : p["closed"], CURRENCIES.index(p["currency"])] = p["held"]
    orders = {}
    for i, j, kind, *rest in b["orders"]:
        orders.setdefault((i, j), {})[kind] = rest
    steps, checked = dict(b["events"][::-1]), 0
    for year in {"development": (2005, 2008, 2015), "final": (2018, 2020, 2026)}[period]:
        for day, entry in saved(f"{period}/days/{year}.json").items():
            i = row[day]
            assert abs(b["balance"][i] - entry["equity"]) <= 0.51
            if i in steps and steps[i] in ("half", "full"):
                assert entry["size_factor"] == {"half": 0.5, "full": 1}[steps[i]]
            for j, d in enumerate(entry["currencies"]):
                assert [VOTE[b["votes"][j][f][i]] for f in range(len(FACTORS))] == d["votes"]
                todo = orders.get((i, j), {})
                assert ("open" in todo) == (d["order"] == "open")
                assert ("halve" in todo) == (d["order"] == "resize")
                assert ("close" in todo) == (
                    d["order"] == "close" or (d["order"] == "open" and held[i, j] != 0)
                )
                assert ("refused" in todo) == (d["gate"] in ("NO_ROOM", "COOLING_OFF"))
                if d["order"] == "hold":
                    assert abs(held[i, j] / 1e5 - d["weight"]) < 0.00006
                if d["order"] == "open":
                    side, why, wanted, size = todo["open"]
                    assert abs(side * size / 1e5 - d["weight"]) < 0.00006
                    assert (why == "cut") == (d["gate"] == "CUT_TO_FIT") == (size < wanted)
                checked += 1
    assert checked > 6000


@pytest.mark.parametrize("period", PERIODS)
def test_it_agrees_with_the_published_balances_trades_and_totals(board, period):
    b = board[period]
    row = {day: i for i, day in enumerate(b["dates"])}
    equity, facts = saved(f"{period}/equity.json"), saved(f"{period}/summary.json")
    assert [b["balance"][row[day]] for day in equity["dates"]] == equity["system"]
    trades = saved(f"{period}/trades.json")
    assert [
        (p["currency"], p["side"], b["dates"][p["opened"]], b["dates"][p["closed"]], p["reason"])
        for p in b["positions"]
    ] == [
        (t["currency"], {"BUY": 1, "SELL": -1}[t["side"]], t["opened"], t["closed"])
        + (t["exit_reason"],)
        for t in trades
    ]
    assert [round(p["net"], 2) for p in b["positions"]] == [t["net_pnl"] for t in trades]
    assert sum(p["net"] > 0 for p in b["positions"]) == facts["wins"]
    assert sum(b["costs"]) == pytest.approx(facts["costs"], abs=5)
    # The second set of books, from the trades alone, ends on the published balance.
    again = balances_again(b["positions"], len(row))
    assert np.abs(again - b["balance"]).max() <= 6
    assert again[-1] == pytest.approx(facts["end_balance"], abs=0.02 * len(trades))


@pytest.mark.parametrize("period", PERIODS)
def test_the_positions_reach_the_published_peaks(board, period):
    b = board[period]
    held = np.zeros((len(b["dates"]), 9))
    for p in b["positions"]:
        held[p["opened"] : p["closed"], CURRENCIES.index(p["currency"])] = p["held"]
    peaks = {r["name"]: r for r in saved(f"{period}/limits.json")["rows"]}
    for name, values in (
        ("All positions", np.abs(held).sum(axis=1)),
        ("Net dollars", np.abs(held.sum(axis=1))),
    ):
        assert values.max() / 1e5 == pytest.approx(peaks[name]["peak"], abs=5e-5)
        assert b["dates"][int(values.argmax())] == peaks[name]["date"]


def same(a, b):
    if isinstance(a, dict):
        return a.keys() == b.keys() and all(same(a[k], b[k]) for k in a)
    if isinstance(a, list):
        return len(a) == len(b) and all(map(same, a, b))
    if isinstance(a, int | float) and not isinstance(a, bool):
        return abs(a - b) <= (1 if isinstance(a, int) else 0.011)
    return a == b


def test_the_saved_file_is_what_the_code_writes(board):
    for period in PERIODS:
        assert (WEB_DATA / f"lab/board/{period}.json").stat().st_size < 650_000
    assert same({"label": LABEL, **board}, saved_file("board"))
