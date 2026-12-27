"""Stories are checked twice: made-up trades for every ending, then every development trade."""

import json
import re
from collections import Counter
from datetime import date, datetime, timedelta
from math import exp

import numpy as np
import pytest

from showwork.engine import run
from showwork.rules import load_rules
from showwork.story import against_plan, choose, collect, middle, stories, tell
from showwork.study import Replay, replay_period
from showwork.types import CURRENCIES, FACTORS, Market, Votes
from test_study import rough_ride
from test_true_reasons import WORDS, read_prices, read_rates, typical_move

RULES = load_rules()
START = date(2012, 1, 2)


def made_up(price, votes, first=0):
    """Only the euro moves. Each number in `votes` is how many factors say buy, or sell if below 0.

    The first price move sets the usual daily move, and with it the stop distance.
    """
    days = len(price)
    dates = tuple(START + timedelta(days=i) for i in range(days))
    prices = np.ones((days, len(CURRENCIES)))
    prices[:, 0] = price
    blank = np.zeros_like(prices)
    market = Market(dates, prices, blank, np.zeros(days), *[blank] * 6)
    vote = np.zeros((days, len(CURRENCIES), len(FACTORS)), dtype=np.int8)
    for t, count in enumerate(votes):
        vote[t, 0, : abs(count)] = np.sign(count)
    table = Votes(vote, vote.astype(float))
    result = run(market, table, RULES, dates[first], dates[-1], keep_decisions=True)
    return Replay("final", dates[first], dates[-1], market, table, result)


def told(price, votes, first=0):
    return stories(made_up(price, votes, first), RULES)


CALM = exp(-0.01)  # with this first price, the stop sits about 5% away


def text_of(story, step):
    return story["steps"][step - 1]["text"]


# --- Made-up trades ---


def test_no_trades_means_no_stories():
    assert told([1.0] * 6, [0] * 6) == []


def test_a_jump_past_the_stop_costs_more_than_the_plan():
    (story,) = told([CALM, 1, 1, 0.9, 0.85, 0.85], [0, 2, 2, 2, 2, 0])
    assert story["picked"] == "The largest loss against its plan"
    assert story["why_picked"].endswith("in the only trade.")
    assert story["lesson"].startswith("A stop line tells us when to get out.")
    assert "past the stop line" in text_of(story, 5)
    assert "Waiting for the next price added" in text_of(story, 7)
    assert story["prices"][-1] == 0.85  # the line ends at the exit, never later


def test_a_rebound_after_the_stop_is_called_luck():
    (story,) = told([CALM, 1, 1, 0.94, 1.02, 1.02], [0, 2, 2, 2, 2, 0])
    assert story["net_pnl"] > 0
    assert "That was luck" in story["lesson"]
    assert "gave back" in text_of(story, 7)


def test_only_gains():
    (story,) = told([CALM, 1, 1, 1.1, 1.2, 1.2], [0, 2, 2, 0, 0, 0])
    assert story["picked"] == "The largest gain"
    assert "we were never behind" in text_of(story, 4)
    assert "Patience paid here" in story["lesson"]


def test_only_losses_and_a_sale():
    (story,) = told([CALM, 1, 1, 1.01, 1.02, 1.02], [0, -2, -2, 0, 0, 0])
    assert story["title"].startswith("We sold the euro and lost $")
    assert "bought it back" in text_of(story, 5)
    assert "If the price rises" in text_of(story, 2)
    assert story["stop"] > story["entry"]
    assert "This loss stayed inside the plan" in story["lesson"]


def test_a_trade_still_open_at_the_end_is_not_finished():
    (story,) = told([CALM, 1, 1, 1.01, 1.02], [0, 2, 2, 2, 2])
    assert "The test ended on 6 Jan 2012" in text_of(story, 5)
    assert "not finished" in story["lesson"]


def test_a_trade_opened_on_the_last_day():
    (story,) = told([CALM, 1, 1], [0, 2, 2])
    assert story["opened"] == story["closed"] == "2012-01-04"
    assert "no time to move" in text_of(story, 4)
    assert [line["amount"] for line in story["bill"]][:3] == [0, 0, 0]


def test_a_flat_price_history_has_no_plan_to_compare_with():
    (story,) = told([1, 1, 1, 1.01, 1.02, 1.02], [0, 2, 2, 0, 0, 0])
    assert story["planned_loss"] == 0
    assert "times" not in text_of(story, 7)


def test_a_missing_price_before_the_decision_leaves_a_gap_in_the_line():
    price = [CALM, 1, np.nan, 1, 1, 1.01, 1.02, 1.02]
    (story,) = told(price, [0, 0, 0, 2, 2, 0, 0, 0])
    assert story["prices"][2] is None
    json.dumps(story, allow_nan=False)


def test_the_yen_is_shown_for_a_hundred():
    replay = replay_period(RULES, "development")
    trade = next(t for t in replay.result.trades if t.currency == "JPY")
    story = tell(replay, trade, RULES)
    assert story["per"] == 100
    assert story["entry"] == pytest.approx(trade.entry * 100)
    assert "prices for 100 yen" in text_of(story, 3)


def test_the_middle_is_a_value_from_the_list():
    assert middle([5]) == 5
    assert middle([4, 1]) == 1
    assert middle([3, 1, 2]) == 2


def test_each_trade_is_told_once_and_by_its_rule():
    replay, _ = rough_ride(3)
    trades = [t for t in replay.result.trades if t.planned_loss > 0]
    picked = {name: trade for name, _, trade in choose(trades, replay.result.dates)}
    assert len(picked) == len(set(picked.values())) == 3
    worst = picked["The largest loss against its plan"]
    assert against_plan(worst) == min(t.net_pnl / t.planned_loss for t in trades)
    assert picked["The largest gain"].net_pnl == max(t.net_pnl for t in trades)
    # The ordinary one: as many longer trades as shorter ones, then the middle result.
    row = {day: i for i, day in enumerate(replay.result.dates)}
    ordinary = picked["The most ordinary trade"]
    days = sorted(row[t.closed] - row[t.opened] for t in trades)
    usual = row[ordinary.closed] - row[ordinary.opened]
    assert usual == days[(len(days) - 1) // 2]
    alike = [t for t in trades if row[t.closed] - row[t.opened] == usual]
    better = sum(against_plan(t) > against_plan(ordinary) for t in alike)
    assert better == len(alike) // 2


def test_every_ending_is_told_and_every_bill_adds_up():
    """Forty wild years: stops, halvings, a pause for the whole account and a stop for good."""
    endings = Counter()
    for seed in range(40):
        replay, rules = rough_ride(seed)
        for trade in replay.result.trades:
            story = tell(replay, trade, rules)
            json.dumps(story, allow_nan=False)
            assert len(story["steps"]) == 7
            check_bill(collect(replay, trade, rules), story)
            endings[trade.exit_reason] += 1
            endings["halved"] += bool(trade.halvings)
            endings["other way"] += "the other way" in text_of(story, 5)
    assert min(endings.values()) > 0
    assert set(endings) == {
        "votes", "stop", "drawdown", "retired", "end of test", "halved", "other way"
    }  # fmt: skip


def check_bill(case, story):
    trade = case.trade
    amounts = {line["name"]: line["amount"] for line in story["bill"]}
    assert sum(round(a * 100) for a in amounts.values()) == round(trade.net_pnl * 100)
    assert all(a == round(a, 2) for a in amounts.values())
    # The price line carries the leftover cents, so it may be two cents away from the ledger.
    assert amounts["Price change"] == pytest.approx(trade.price_pnl, abs=0.021)
    assert case.interest - case.markup == pytest.approx(trade.carry_pnl, abs=1e-6)
    assert case.profit[-1] == pytest.approx(trade.price_pnl, abs=1e-6)


# --- Every development trade, read back and worked out again from the raw files ---

MONEY = r"\$[\d,]+"
PRICE = r"\$\d+\.\d{4}"
DAY = r"\d+ \w{3} \d{4}"


@pytest.fixture(scope="module")
def replay():
    return replay_period(RULES, "development")


@pytest.fixture(scope="module")
def raw():
    days, prices = read_prices()
    return days, prices, typical_move(prices), read_rates()


def shown(day):
    return datetime.strptime(day, "%d %b %Y").date()


def amount(text):
    return float(text.replace("$", "").replace(",", ""))


def near(text, truth):
    """Printed in whole dollars, without a sign."""
    return abs(amount(text) - abs(truth)) <= 0.5 + 1e-6


def work_out(replay, trade, raw):
    """The facts of one trade from prices, rates and rules, without story.py or the ledger."""
    days, prices, usual, rates = raw
    j, side = CURRENCIES.index(trade.currency), trade.side
    a, b = days.index(trade.opened), days.index(trade.closed)
    first = days.index(replay.result.dates[0])
    p = prices[:, j]
    opening = replay.result.decisions[(a - 1 - first) * 9 + j]
    balance = replay.result.equity[a - 1 - first]
    units = abs(opening.weight) * balance / p[a - 1]
    away = usual[a - 1, j] * RULES["sizing"]["stop_sigmas"]
    costs = RULES["costs"]

    def rate(code, day):
        return [r for d, r in rates[code] if d < day][-1]

    def fee(t, amount):
        double = costs["early_multiplier"] if days[t] <= costs["early_until"] else 1
        return amount * p[t] * costs["one_way_bp"][trade.currency] / 10_000 * double

    holding, path, interest, markup, fees = units, [0.0], 0.0, 0.0, fee(a, units)
    for t in range(a + 1, b + 1):
        path.append(path[-1] + side * holding * (p[t] - p[t - 1]))
        year_part = (days[t] - days[t - 1]).days / 365
        gap = rate(trade.currency, days[t - 1]) - rate("USD", days[t - 1])
        interest += side * holding * p[t - 1] * gap / 100 * year_part
        markup += holding * p[t - 1] * costs["financing_markup_pct"] / 100 * year_part
        if days[t] in trade.halvings:
            holding /= 2
            fees += fee(t, holding)
    fees += fee(b, holding)
    return {
        "a": a, "b": b, "p": p, "days": days, "opening": opening, "balance": balance,
        "units": units, "away": away, "stop": p[a] * (1 - side * away), "path": path,
        "interest": interest, "markup": markup, "fees": fees, "side": side,
        "planned": units * p[a] * away, "net": path[-1] + interest - markup - fees,
        "closing": replay.result.decisions[(max(b - 1, a - 1) - first) * 9 + j],
    }  # fmt: skip


def check_words(story, trade, f):
    """Match every step in full, then check each printed number against the facts."""
    per = 100 if trade.currency == "JPY" else 1
    p, a, b, days, side = f["p"], f["a"], f["b"], f["days"], f["side"]
    name = WORDS[trade.currency]

    def price(text, truth):
        return abs(amount(text) - truth * per) <= 0.00005 + 1e-9

    # 1. Why
    text = text_of(story, 1)
    match = re.fullmatch(
        rf"This is what we knew on ({DAY})\. (.+) (Buy|Sell) was ahead by (\d) votes\. We need 2\."
        rf"( Selling gains if the {name} falls against the US dollar\.)?",
        text,
    )
    assert match and shown(match[1]) == days[a - 1]
    votes = {}
    for names, word in re.findall(r"([A-Z][\w, ]*?) (?:said|had) (buy|sell|no view)\.", match[2]):
        for factor in re.split(", | and ", names):
            votes[factor.lower()] = {"buy": 1, "sell": -1, "no view": 0}[word]
    assert tuple(votes[factor] for factor in FACTORS) == f["opening"].votes
    assert int(match[4]) == abs(sum(votes.values())) >= 2
    assert (match[3] == "Buy") == (side > 0) == (match[5] is None)

    # 2. The plan
    match = re.fullmatch(
        rf"(Buy|Sell) ({MONEY}) worth, (\d+\.\d)% of our balance\."
        r"( That is half the normal size, because the whole balance had fallen\.)?"
        r"( It was cut further, because other trades had used most of the room\.)?"
        r" If the price (falls|rises) (\d+\.\d)%, get out\. That is the stop line\."
        rf" Getting out there would lose about ({MONEY})\."
        r" What could go wrong: we see one price a day, so it can jump past the line\."
        rf" A sudden (\d+)% jump would lose about ({MONEY})\.",
        text_of(story, 2),
    )
    size = f["units"] * p[a - 1]
    jump = RULES["sizing"]["stress_gap"][trade.currency]
    full = min(
        RULES["sizing"]["planned_loss"] / f["away"],
        RULES["sizing"]["stress_loss"] / jump,
        RULES["sizing"]["position_cap"],
    )
    assert match and (match[1], match[6]) == (("Buy", "falls") if side > 0 else ("Sell", "rises"))
    assert near(match[2], size) and abs(float(match[3]) - size / f["balance"] * 100) <= 0.0501
    if match[5] is None:
        assert size / f["balance"] == pytest.approx(full * (0.5 if match[4] else 1))
    else:
        assert size / f["balance"] < full * (0.5 if match[4] else 1)
    assert abs(float(match[7]) - f["away"] * 100) <= 0.0501 and near(match[8], f["planned"])
    assert int(match[9]) == round(jump * 100) and near(match[10], size * jump)

    # 3. The order
    match = re.fullmatch(
        rf"We (bought|sold) at the next daily price, ({PRICE}) on ({DAY})\."
        rf" It was ({PRICE}) when we decided\.(?: The wait (saved|cost) us ({MONEY})\.)?"
        rf" The stop line is at ({PRICE})\.( These are prices for 100 yen\.)?",
        text_of(story, 3),
    )
    wait = side * f["units"] * (p[a - 1] - p[a])
    assert match and (match[1] == "bought") == (side > 0) and price(match[2], p[a])
    assert shown(match[3]) == days[a] and price(match[4], p[a - 1]) and price(match[7], f["stop"])
    assert (match[5] == "saved") == (wait > 0.5) and near(match[6] or "0", wait)
    assert (match[8] is None) == (per == 1)

    # 4. While we held it
    text, path = text_of(story, 4), f["path"]
    if b - a == 1:
        assert text.startswith("We kept it for 1 trading day, so the price moved only once.")
    else:
        match = re.fullmatch(
            rf"We kept it for (\d+) trading days\. Counting the price alone:"
            rf" (?:at best we were ({MONEY}) ahead, on ({DAY});|we were never ahead;)"
            rf" (?:at worst we were ({MONEY}) behind, on ({DAY})\.|we were never behind\.)"
            rf"((?: On {DAY} we halved it, because the whole balance had fallen\.)*)",
            text,
        )
        assert match and int(match[1]) == b - a
        assert near(match[2] or "0", max(path)) and near(match[4] or "0", min(path))
        for day, extreme in ((match[3], max(path)), (match[5], min(path))):
            assert day is None or path[days.index(shown(day)) - a] == pytest.approx(extreme)
    halved = re.findall(rf"On ({DAY}) we halved it", text)
    assert tuple(map(shown, halved)) == trade.halvings

    # 5. Why we closed it
    text, before = text_of(story, 5), f["closing"].votes
    ending = (
        rf" We (sold|bought it back) at the next daily price, ({PRICE}) on ({DAY})\."
        r"( We also opened a new trade the other way\.)?"
    )
    if trade.exit_reason == "end of test":
        match = re.fullmatch(
            rf"The test ended on ({DAY}), so we closed it at that day's price, ({PRICE})\."
            r" The system had not chosen to close it\.",
            text,
        )
        assert match and shown(match[1]) == days[b] == RULES["periods"]["development_end"]
        assert price(match[2], p[b])
        assert side * sum(before) > 0
    elif trade.exit_reason == "stop":
        match = re.fullmatch(
            rf"On ({DAY}) the price was ({PRICE}), (?:past|at) the stop line at"
            rf" ({PRICE})\.{ending}",
            text,
        )
        assert match and shown(match[1]) == days[b - 1] and price(match[2], p[b - 1])
        assert price(match[3], f["stop"]) and side * (p[b - 1] - f["stop"]) <= 1e-12
        # It really was the first day past the line.
        assert all(side * (p[t] - f["stop"]) > 0 for t in range(a, b - 1))
    else:
        match = re.fullmatch(
            rf"On ({DAY}), (.+?)\. (Buy and sell were level|(?:Buy|Sell) was ahead by \d votes?),"
            rf" so the votes no longer backed our trade\.{ending}",
            text,
        )
        assert match and shown(match[1]) == days[b - 1]
        now = dict(zip(FACTORS, f["opening"].votes, strict=True))
        words = {"buy": 1, "sell": -1, "no view": 0}
        moves = re.findall(
            r"(\w+) had moved from (buy|sell|no view) to (buy|sell|no view)", match[2]
        )
        for factor, old, new in moves:
            assert now[factor.lower()] == words[old]
            now[factor.lower()] = words[new]
        assert tuple(now.values()) == before
        net = sum(before)
        level = "Buy and sell were level"
        ahead = f"{'Buy' if net > 0 else 'Sell'} was ahead by {abs(net)} vote" + "s" * (net**2 > 1)
        assert match[3] == (ahead if net else level) and side * net <= 0
    if trade.exit_reason != "end of test":
        did, last_price, last_day, reversed_ = match.groups()[-4:]
        assert (did == "sold") == (side > 0) and price(last_price, p[b])
        assert shown(last_day) == days[b]
        assert (reversed_ is not None) == (side * f["closing"].weight < 0)

    # 6. The bill
    lines = [line["amount"] for line in story["bill"]]
    right = [path[-1], f["interest"], -f["markup"], -f["fees"]]
    assert lines == pytest.approx(right, abs=0.021)
    assert story["bill"][3]["name"] == f"Charge on {2 + len(trade.halvings)} orders"
    assert round(sum(lines), 2) == story["net_pnl"] == pytest.approx(f["net"], abs=0.006)

    # 7. Plan and result
    match = re.fullmatch(
        rf"We planned to lose about ({MONEY}) at the stop line\."
        rf" We (?:ended level|(made|lost) ({MONEY})\."
        r" That is (?:(\d+\.\d\d) times|(\d+)% of|under 1% of) the planned loss)\."
        rf"(?: By the day it reached the line, the price had cost us ({MONEY})\."
        rf" Waiting for the next price (added|gave back) ({MONEY})\.)?",
        text_of(story, 7),
    )
    assert match and near(match[1], f["planned"]) and near(match[3] or "0", f["net"])
    times = abs(f["net"]) / f["planned"]
    if match[2]:
        assert (match[2] == "made") == (f["net"] > 0)
        assert abs(float(match[4] or 0) - times) <= 0.00501 if match[4] else times < 1
        assert match[5] is None or abs(int(match[5]) - times * 100) <= 0.501
    assert (match[6] is not None) == (trade.exit_reason == "stop")
    if match[6]:
        assert near(match[6], path[-2]) and near(match[8], path[-1] - path[-2])
        assert (match[7] == "added") == (path[-1] < path[-2])


def check_lesson(text, trade, f):
    """Each lesson makes a claim about this trade. Check the claim."""
    earned, charges = f["path"][-1] + f["interest"], f["markup"] + f["fees"]
    net, planned, reason = f["net"], f["planned"], trade.exit_reason
    numbers = [amount(n) for n in re.findall(MONEY, text)]
    truths = {
        "The test stopped before": reason == "end of test",
        "We ended level": abs(net) <= 0.5 and near(f"${max(numbers or [0])}", earned),
        "The price went against us": net > 0 >= f["path"][-1] and f["interest"] > 0,
        "The price came back": reason == "stop" and net > 0,
        "Patience paid here": reason == "votes" and net > planned,
        "One small gain": 0 < net <= planned,
        "A stop line tells us": reason == "stop" and -net > planned,
        "A planned loss is an aim": reason == "votes" and -net > planned,
        "Being right was not enough": net < 0 < earned and len(numbers) == 2
        and near(f"${numbers[0]}", earned) and near(f"${numbers[1]}", charges),
        "The stop line did its job": reason == "stop" and 0 < -net <= planned,
        "Losing trades are normal": reason == "votes" and 0 < -net <= planned,
    }  # fmt: skip
    claims = [true for start, true in truths.items() if text.startswith(start)]
    assert claims == [True], text
    if covered := re.search(r"covered (\d+\.\d) planned losses", text):
        assert abs(float(covered[1]) - net / planned) <= 0.0501


def test_every_word_and_number_in_every_development_story(replay, raw):
    seen = Counter()
    for trade in replay.result.trades:
        story, facts = tell(replay, trade, RULES), work_out(replay, trade, raw)
        check_words(story, trade, facts)
        check_lesson(story["lesson"], trade, facts)
        check_bill(collect(replay, trade, RULES), story)
        seen[story["lesson"][:12]] += 1
    assert sum(seen.values()) == len(replay.result.trades) > 500


@pytest.mark.parametrize(
    ("step", "old", "new"),
    [
        (1, "said buy", "said sell"),
        (2, "falls", "rises"),
        (2, "$2,3", "$2,4"),
        (3, "cost us", "saved us"),
        (4, "ahead", "behind"),
        (5, "past the stop line", "far from the stop line"),
        (5, "$1.37", "$1.38"),
        (7, "2.68 times", "2.58 times"),
        (7, "added", "gave back"),
    ],
)
def test_a_planted_error_in_a_story_is_caught(replay, raw, step, old, new):
    trade = min(replay.result.trades, key=against_plan)
    story, facts = tell(replay, trade, RULES), work_out(replay, trade, raw)
    assert old in story["steps"][step - 1]["text"]
    story["steps"][step - 1]["text"] = story["steps"][step - 1]["text"].replace(old, new, 1)
    with pytest.raises(AssertionError):
        check_words(story, trade, facts)


def test_featured_development_trades(replay):
    """The three trades the page shows. They change only if a trade or a rule changes."""
    chosen = [story["id"] for story in stories(replay, RULES)]
    assert chosen == ["2016-06-20-GBP", "2005-03-23-SEK", "2010-11-18-SEK"]
