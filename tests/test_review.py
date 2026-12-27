import json
from dataclasses import replace
from datetime import date, timedelta

import numpy as np
import pytest

from showwork import review
from showwork.engine import prepare, run
from showwork.rules import load_rules, with_changes
from showwork.types import CURRENCIES, FACTORS, Gate, Market, Order, Votes

RULES = load_rules()
# Short enough for small made-up markets.
SMALL = with_changes(
    RULES,
    **{"evidence.min_shift": 20, "evidence.fakes": 50, "evidence.bootstrap_draws": 199},
)


def market_and_votes(price, rate=1.0, usd_rate=1.0, start=date(2012, 1, 2), dates=None):
    dates = dates or tuple(start + timedelta(days=i) for i in range(len(price)))
    blank = np.zeros_like(price)
    market = Market(dates, price, blank + rate, np.zeros(len(price)) + usd_rate, *[blank] * 6)
    vote = np.zeros((*price.shape, len(FACTORS)), dtype=np.int8)
    return market, Votes(vote, vote.astype(float))


def random_case(seed, days=120):
    rng = np.random.default_rng(seed)
    price = np.exp(np.cumsum(rng.normal(0, 0.006, (days, len(CURRENCIES))), axis=0))
    market, votes = market_and_votes(price, rate=rng.uniform(-1, 8, price.shape), usd_rate=2.0)
    votes.vote[:] = rng.integers(-1, 2, votes.vote.shape)
    return market, votes


def play(market, votes, rules=SMALL, **options):
    return run(market, votes, rules, market.dates[0], market.dates[-1], **options)


def review_all(market, votes, rules=SMALL):
    result = play(market, votes, rules, keep_decisions=True)
    dates = market.dates[0], market.dates[-1]
    return review.review_money(market, votes, result, rules, *dates, workers=1)


@pytest.fixture
def weekend():
    """Trend and Carry buy 250,000 euros on Friday at 1.46 and sell on Tuesday at 1.4892."""
    dates = tuple(date(2012, 3, day) for day in (1, 2, 5, 6, 7))
    market, votes = market_and_votes(np.ones((5, len(CURRENCIES))), dates=dates)
    market.price[:, 0] = [1, 1.46, 1.4746, 1.4892, 2]
    market.rate[:, 0] = [99, 3.5, 0.5, 99, 99]
    market.usd_rate[:] = [25, 2, 1, 25, 25]
    votes.vote[0, 0, :2] = 1
    votes.vote[1, 0, 0] = 1
    return market, votes


# --- The money bridge


def test_bridge_of_one_trade_by_hand(weekend):
    bridge = review.money_bridge(play(*weekend), RULES)
    # Friday to Monday: $365,000 at +1.5% for 3 days. Monday to Tuesday: $368,650 at -0.5%.
    assert bridge["interest"] == pytest.approx(45 - 5.05)
    assert bridge["markup"] == pytest.approx(-(15 + 5.05))  # 0.5% on the same amounts
    assert bridge["price"] == pytest.approx(250_000 * (1.4892 - 1.46))
    assert bridge["costs"] == pytest.approx(-(73 + 74.46))  # 2 basis points each way
    assert bridge["net"] == pytest.approx(7172.44)


@pytest.mark.parametrize("seed", range(6))
@pytest.mark.parametrize("account_limits", [True, False])
def test_bridge_adds_up_to_the_ledger_to_the_cent(seed, account_limits):
    result = play(*random_case(seed), account_limits=account_limits)
    bridge = review.money_bridge(result, RULES)
    assert len(result.trades) > 20
    parts = bridge["price"] + bridge["interest"] + bridge["costs"] + bridge["markup"]
    assert parts == pytest.approx(bridge["net"], abs=0.005)
    assert bridge["net"] == pytest.approx(sum(t.net_pnl for t in result.trades), abs=0.005)
    assert bridge["price"] == pytest.approx(sum(t.price_pnl for t in result.trades), abs=0.005)
    assert bridge["costs"] == pytest.approx(-sum(t.costs for t in result.trades), abs=0.005)


def test_equal_rates_earn_no_interest_before_the_markup():
    market, votes = random_case(1)
    market.rate[:] = 2.0
    bridge = review.money_bridge(play(market, votes), RULES)
    assert bridge["interest"] == pytest.approx(0, abs=0.005)
    assert bridge["markup"] < -100


def test_two_factors_that_need_each_other_share_every_line_equally(weekend):
    market, votes = weekend
    replays = review.replay_every_mix(market, votes, RULES, market.dates[0], market.dates[-1])
    split = review.factor_bridges(replays, RULES)
    trend, carry, *others = split["rows"]
    for row in (trend, carry):
        assert row["price"] == pytest.approx(3650)
        assert row["interest"] == pytest.approx(19.975)
        assert row["costs"] == pytest.approx(-73.73)
        assert row["markup"] == pytest.approx(-10.025)
        assert row["net"] == pytest.approx(3586.22)
    assert all(row[line] == 0 for row in others for line in review.LINES)


def test_factor_rows_add_up_to_the_replay_without_limits():
    market, votes = random_case(3)
    replays = review.replay_every_mix(market, votes, RULES, market.dates[0], market.dates[-1])
    split = review.factor_bridges(replays, RULES)
    unlimited = review.money_bridge(play(market, votes, account_limits=False), RULES)
    assert split["total"] == unlimited
    for line in review.LINES:
        assert sum(row[line] for row in split["rows"]) == pytest.approx(unlimited[line], abs=0.005)
    for row in split["rows"]:
        parts = row["price"] + row["interest"] + row["costs"] + row["markup"]
        assert parts == pytest.approx(row["net"], abs=0.005)


@pytest.mark.parametrize(
    "price, interest, charges, start",
    [
        (
            -40,
            30,
            5,
            "The trades lost $10 before charges. Charges took $5, so $15 was lost in all.",
        ),
        (40, -10, 5, "The trades made $30 before charges. Charges took $5, so $25 was left."),
        (20, 10, 50, "The trades made $30 before charges. Charges took $50, so $20 was lost in"),
        (20, 10, 30, "The trades made $30 before charges. Charges took $30, so nothing was left."),
        (-10, 10, 5, "The trades broke even before charges. Charges took $5, so $5 was lost in"),
    ],
)
def test_answer_is_right_for_every_mix_of_signs(price, interest, charges, start):
    bridge = {"price": price, "interest": interest, "costs": -charges, "markup": 0.0}
    bridge["net"] = price + interest - charges
    answer = review.money_answer(bridge, trades=3)
    assert answer.startswith(start)
    assert ("Price moves made" in answer) == (price > 0)
    assert ("interest cost" in answer) == (interest < 0)


def test_factors_answer_names_the_best_and_the_worst():
    def answer(*nets):
        return review.factors_answer(
            [{"name": n, "net": v} for n, v in zip(("Trend", "Carry"), nets, strict=True)]
        )

    assert answer(5000, -7000) == "Trend made the most, $5,000. Carry lost the most, $7,000."
    assert answer(-1, -7000) == "No factor made money. Carry lost the most, $7,000."
    assert answer(2, 1) == "Trend made the most, $2. No factor lost money."
    assert answer(0, 0) == "No factor made money. No factor lost money."


# --- The whole system against its fakes


def test_all_five_votes_move_together_and_the_warm_up_stays():
    _, votes = random_case(2, days=30)
    moved = review.shift_all_votes(votes, 4, slice(10, 30))
    np.testing.assert_array_equal(moved.vote[:10], votes.vote[:10])
    np.testing.assert_array_equal(moved.vote[14:30], votes.vote[10:26])
    np.testing.assert_array_equal(moved.vote[10:14], votes.vote[26:30])
    np.testing.assert_array_equal(moved.reading[14:30], votes.reading[10:26])


def test_a_shift_of_zero_is_the_real_system():
    market, votes = random_case(4)
    dates = {"start": market.dates[0], "end": market.dates[-1]}
    real = play(market, votes, account_limits=False)
    days = len(market.dates)
    profits = review.fake_profits(
        [0, days, 30], market=market, votes=votes, rules=RULES, rows=slice(0, days), **dates
    )
    assert profits[0] == profits[1] == real.equity[-1] - real.equity[0]
    assert profits[2] != profits[0]


@pytest.mark.parametrize("workers", [1, 2])
def test_votes_that_know_tomorrow_beat_all_their_shifts(workers):
    market, votes = random_case(5, days=200)
    # Decide today, fill tomorrow, earn the move after that.
    move = np.sign(market.price[2:] - market.price[1:-1])
    votes.vote[:] = 0
    votes.vote[:-2, :, :2] = move[:, :, None]
    dates = market.dates[0], market.dates[-1]
    real = play(market, votes, account_limits=False)
    row = review.system_against_fakes(real, market, votes, SMALL, *dates, workers=workers)
    assert row["beaten"] == row["fakes"] == 50
    assert row["middle_fake"] < row["real_net"]
    assert "beat 50 of them. That is hard to put down to luck." in row["answer"]


def test_system_answer_does_not_praise_a_poor_rank():
    assert "no sign that the timing helped" in review.system_answer(476, 999, 0.524, 9)
    assert "not enough to rule out luck" in review.system_answer(700, 999, 0.3, 9)
    assert "nothing to compare" in review.system_answer(0, 999, 1.0, 0)


# --- The safety rules


@pytest.mark.parametrize(
    "times_used, low, high, word",
    [
        (0, 0.0, 0.0, "never used"),
        (3, 0.001, 0.02, "helped"),
        (3, -0.02, -0.001, "hurt"),
        (3, -0.02, 0.01, "can't tell"),
        (3, 0.0, 0.02, "can't tell"),
        (3, -0.02, 0.0, "can't tell"),
    ],
)
def test_the_rule_for_the_word(times_used, low, high, word):
    assert review.choose_word(times_used, low, high) == word


def test_turning_a_rule_off_changes_a_copy_and_leaves_every_size_alone():
    before = load_rules()
    market, _ = random_case(6)
    without = review.rules_without(before)
    assert before == RULES
    assert prepare(market, without["stop"]).sizes == prepare(market, RULES).sizes
    assert without["stop"]["limits"] == RULES["limits"]
    for name in ("drawdown", "daily_monthly"):
        assert without[name]["sizing"] == RULES["sizing"]
        assert without[name]["limits"]["retire_drawdown"] == RULES["limits"]["retire_drawdown"]


def test_the_stop_by_hand():
    # Forty quiet days that swing by 1%, then a fall, then a full recovery.
    price = np.ones((46, len(CURRENCIES)))
    price[1:40:2] = 1.01
    price[41:45, 0] = [0.90, 0.80, 0.80, 0.80]
    price[45, 0] = 1.0
    market, votes = market_and_votes(price, rate=1.5)  # a 0.5% gap pays for the markup
    votes.vote[39:, 0, :2] = 1  # decided on day 39, filled at 1.00 on day 40
    result = run(market, votes, SMALL, market.dates[39], market.dates[-1], keep_decisions=True)
    dates = market.dates[39], market.dates[-1]
    stop, drawdown, limits = review.check_rules(result, market, votes, SMALL, *dates)

    (trade,) = result.trades
    assert (trade.entry, trade.exit, trade.exit_reason) == (1.0, 0.8, "stop")
    # With the stop: sold at 0.80. Without it: sold at 1.00 on the last day.
    fee = 0.0002
    lost = trade.units * (0.2 + fee + 0.8 * fee)
    kept = trade.units * 2 * fee
    assert stop["return_with"] == pytest.approx(-lost / 1e6)
    assert stop["return_without"] == pytest.approx(-kept / 1e6)
    assert (stop["times_used"], stop["what_it_did"]) == (1, "Closed 1 trade.")
    assert stop["effect_low"] < stop["return_with"] - stop["return_without"] < stop["effect_high"]
    for row in (drawdown, limits):
        assert (row["times_used"], row["word"]) == (0, "never used")
        assert row["what_it_did"] == "It never had to act."
        assert row["return_with"] == row["return_without"]


def test_counting_what_the_rules_did():
    market, votes = random_case(7, days=40)
    result = play(market, votes, keep_decisions=True)
    quiet = [replace(d, order=Order.NONE, gate=Gate.OK) for d in result.decisions]
    quiet[0] = replace(quiet[0], order=Order.OPEN)  # day 0, full size
    quiet[9] = replace(quiet[9], order=Order.OPEN)  # day 1, half size
    quiet[18] = replace(quiet[18], gate=Gate.DAILY_LOSS)
    quiet[19] = replace(quiet[19], gate=Gate.DAILY_LOSS)  # the same day counts once
    quiet[27] = replace(quiet[27], gate=Gate.MONTHLY_LOSS)
    ladder = np.ones(40)
    ladder[1] = 0.5
    trades = [replace(t, exit_reason="votes", halvings=()) for t in result.trades]
    trades[0] = replace(trades[0], halvings=(market.dates[2],))
    trades[1] = replace(trades[1], exit_reason="stop")
    made_up = replace(result, decisions=tuple(quiet), trades=tuple(trades), size_factor=ladder)
    assert review.rule_use(made_up) == {
        "stop": (1, "Closed 1 trade."),
        "drawdown": (2, "Halved 1 open position and opened 1 at half size. It never had to pause."),
        "daily_monthly": (2, "Refused new trades on 2 days."),
    }
    with pytest.raises(ValueError, match="keep_decisions"):
        review.rule_use(replace(result, decisions=()))


@pytest.mark.parametrize("seed", range(4))
def test_a_rule_that_never_acts_changes_nothing(seed):
    for row in review_all(*random_case(seed))["rules"]["rows"]:
        if row["times_used"] == 0:
            assert row["word"] == "never used"
            assert row["return_with"] == row["return_without"]


def test_rules_answer_names_only_what_is_clear():
    def rows(*words):
        names = ("The stop", "The drawdown rule", "The daily and monthly limits")
        return [{"name": n, "word": w} for n, w in zip(names, words, strict=True)]

    assert review.rules_answer(rows("hurt", "helped", "never used")) == (
        "The drawdown rule helped. The stop hurt."
    )
    unclear = review.rules_answer(rows("can't tell", "can't tell", "never used"))
    assert unclear == "No rule clearly helped or hurt."
    assert review.rules_answer(rows(*["never used"] * 3)) == "No rule ever had to act."


# --- Storm


def test_each_storm_keeps_the_gains_its_votes_could_make():
    dates = [date(2008, 9, 1) + timedelta(days=i) for i in range(10)]
    stormy = np.array([0, 1, 1, 0, 1, 0, 0, 0, 0, 1], dtype=bool)
    gain = np.array([0, 9, 1, 2, 4, 8, 16, 32, 64, 128.0])
    storms = review.storm_episodes(dates, stormy, gain)
    first, second, last = storms["episodes"]
    # Days 1 and 2 are stormy, so their votes earn from day 2 to day 4.
    assert first == {"from": "2008-09-02", "to": "2008-09-03", "days": 2, "gain": 1 + 2 + 4}
    assert (second["days"], second["gain"]) == (1, 8 + 16)
    assert (last["days"], last["gain"]) == (1, 0)  # no fixing left to fill at
    assert storms["total"] == 264
    assert storms["between"] == 264 - 7 - 24


def test_storm_answers():
    def answer(*gains):
        episodes = [{"from": "2008-09-22", "gain": gain} for gain in gains]
        return review.storm_answer({"episodes": episodes, "total": sum(gains)})

    assert answer() == "There were no stormy days, so Storm never voted."
    assert answer(75_929, -1000) == (
        "Over 2 storms, Storm's votes left the system $74,929 better off. "
        "The best storm, which began on 22 September 2008, made $75,929."
    )
    assert answer(-5, -7).endswith("$12 worse off. No storm made money.")
    assert answer(50) == "Over 1 storm, Storm's votes left the system $50 better off."
    assert "changed nothing overall. No storm made money." in answer(0, 0)


# --- Periods the final test might bring


def everything_adds_up(money):
    json.dumps(money, allow_nan=False)
    bridge = money["bridge"]
    parts = bridge["price"] + bridge["interest"] + bridge["costs"] + bridge["markup"]
    assert parts == pytest.approx(bridge["net"], abs=0.005)
    storms = money["storms"]
    assert sum(e["gain"] for e in storms["episodes"]) + storms["between"] == pytest.approx(
        storms["total"], abs=0.005
    )


def test_a_period_without_a_single_trade():
    market, votes = random_case(8)
    votes.vote[:] = 0
    money = review_all(market, votes)
    everything_adds_up(money)
    assert money["answer"] == "No money moved. The system never traded."
    assert money["system"]["beaten"] == 0
    assert "nothing to compare" in money["system"]["answer"]
    assert money["rules"]["answer"] == "No rule ever had to act."
    assert money["storms"] == {
        "answer": "There were no stormy days, so Storm never voted.",
        "total": 0,
        "between": 0,
        "episodes": [],
    }


def test_a_period_that_makes_money():
    price = np.ones((120, len(CURRENCIES)))
    price[1::2] = 1.001
    price[:, 0] = 1.002 ** np.arange(120)
    market, votes = market_and_votes(price)
    votes.vote[:, 0, :2] = 1
    money = review_all(market, votes)
    everything_adds_up(money)
    assert money["bridge"]["net"] > 0
    assert money["answer"].startswith("The trades made $")
    assert " was left." in money["answer"]


def test_a_period_with_storms_adds_up():
    market, votes = random_case(9)
    storm = FACTORS.index("storm")
    votes.vote[:, :, storm] = 0
    votes.vote[30:40, :, storm] = 1
    votes.vote[41, 2, storm] = -1
    votes.vote[-1, 0, storm] = 1
    money = review_all(market, votes)
    everything_adds_up(money)
    assert [e["days"] for e in money["storms"]["episodes"]] == [10, 1, 1]
