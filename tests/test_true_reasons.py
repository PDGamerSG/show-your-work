"""Read every generated sentence back, and recompute it from the raw files.

The readings below are worked out again from data/raw. Nothing here uses data.py, factors.py,
risk.py or the word lists in explain.py. If the text and the raw files disagree, a test fails.
"""

import csv
import re
from calendar import monthrange
from collections import Counter
from datetime import date, timedelta
from math import exp, log

import numpy as np
import pytest

from showwork.explain import nearest_flip, reading_text, sentence
from showwork.rules import ROOT, load_rules
from showwork.study import replay_period
from showwork.types import CURRENCIES, FACTORS
from test_explain import apply_sentence, outcome

RULES = load_rules()
RAW = ROOT / "data/raw"
START = RULES["periods"]["warmup_start"]
END = RULES["periods"]["development_end"]
WORDS = {
    "EUR": "euro", "JPY": "yen", "GBP": "British pound", "CHF": "Swiss franc",
    "AUD": "Australian dollar", "NZD": "New Zealand dollar", "CAD": "Canadian dollar",
    "SEK": "Swedish krona", "NOK": "Norwegian krone",
}  # fmt: skip
COUNTS = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5}


# --- The raw files, read again. Rows after 2016 are dropped as they are read. ---


def rows(name, column):
    with (RAW / name).open(encoding="utf-8", newline="") as file:
        for row in csv.DictReader(file):
            if row[column] and row[column] <= END.isoformat():
                yield row


def read_prices():
    """Dollars for one unit of each currency, oldest day first."""
    table = {}
    for row in rows("ecb_eurofxref_hist.csv", "Date"):
        day = date.fromisoformat(row["Date"])
        if day >= START:
            usd = float(row["USD"])
            table[day] = [usd if c == "EUR" else usd / float(row[c]) for c in CURRENCIES]
    days = sorted(table)
    return days, np.array([table[day] for day in days])


def read_rates():
    """For each currency, a list of (day, rate). The yen had no target rate for some years."""
    rates = {code: [] for code in ("USD", *CURRENCIES)}
    for row in rows("bis_policy_rates_daily_g10.csv", "date"):
        day = date.fromisoformat(row["date"])
        no_target = date(2001, 3, 19) <= day <= date(2006, 3, 8) or date(2013, 4, 4) <= day <= date(
            2016, 9, 20
        )
        for code in rates:
            if code != "EUR" and row[code]:
                rates[code].append((day, float(row[code])))
            elif code == "JPY" and no_target:
                rates[code].append((day, rates[code][-1][1]))
    for row in rows("ecb_deposit_facility_daily.csv", "date"):
        if row["ecb_deposit_facility_rate"]:
            day = date.fromisoformat(row["date"])
            rates["EUR"].append((day, float(row["ecb_deposit_facility_rate"])))
    return rates


def read_consumer_prices():
    """Each month counts from the end of the fourth month after it."""
    levels = {code: [] for code in ("USD", *CURRENCIES)}
    for row in rows("bis_cpi_monthly_g10.csv", "month"):
        year, month = map(int, row["month"].split("-"))
        month += RULES["value"]["cpi_lag_months"]
        if month > 12:
            year, month = year + 1, month - 12
        usable = date(year, month, monthrange(year, month)[1])
        for code in levels:
            if row[code]:
                levels[code].append((usable, float(row[code])))
    return levels


def read_positions():
    """For each currency, a list of (first usable day, report day, net share of all contracts)."""
    reports = {code: [] for code in CURRENCIES}
    for row in rows("cftc_cot_fx_futures_weekly.csv", "first_usable_ecb_fixing"):
        net = int(row["noncomm_long"]) - int(row["noncomm_short"])
        reports[row["currency"]].append(
            (
                date.fromisoformat(row["first_usable_ecb_fixing"]),
                date.fromisoformat(row["report_date"]),
                net / int(row["open_interest"]),
            )
        )
    return {code: sorted(found) for code, found in reports.items()}


def follow(days, observations, *, same_day):
    """The position in `observations` of the newest one known on each day, or None."""
    found, i = [], 0
    for day in days:
        while i < len(observations) and (
            observations[i][0] < day or (same_day and observations[i][0] == day)
        ):
            i += 1
        found.append(i - 1 if i else None)
    return found


# --- The five readings, worked out again. None means there is nothing current to read. ---


def trend_readings(price):
    """How many of the three periods rose, and how many fell."""
    answers = [None] * len(price)
    for t in range(max(RULES["trend"]["lookbacks"]), len(price)):
        earlier = [price[t - k] for k in RULES["trend"]["lookbacks"]]
        answers[t] = (sum(price[t] > p for p in earlier), sum(price[t] < p for p in earlier))
    return answers


def carry_readings(days, own, usd):
    answers = []
    pairs = zip(
        days, follow(days, own, same_day=False), follow(days, usd, same_day=False), strict=True
    )
    for day, i, k in pairs:
        old = day - timedelta(days=RULES["decision"]["max_stale_days"])
        current = i is not None and k is not None and min(own[i][0], usd[k][0]) >= old
        answers.append(own[i][1] - usd[k][1] if current else None)
    return answers


def value_readings(days, price, own, usd):
    """How far the price after inflation is from its five-year average, as a true share."""
    logs = np.full(len(days), np.nan)
    pairs = zip(follow(days, own, same_day=True), follow(days, usd, same_day=True), strict=True)
    for t, (i, k) in enumerate(pairs):
        if i is not None and k is not None:
            logs[t] = log(price[t] * own[i][1] / usd[k][1])
    window = RULES["value"]["window"]
    answers = [None] * len(days)
    for t in range(window - 1, len(days)):
        average = logs[t - window + 1 : t + 1].sum() / window
        answers[t] = None if np.isnan(average) else exp(logs[t] - average) - 1
    return answers


def storm_readings(prices):
    moves = np.abs(np.log(prices[1:] / prices[:-1])).sum(axis=1) / len(CURRENCIES)
    short, long = RULES["storm"]["short_window"], RULES["storm"]["long_window"]
    answers = [None] * len(prices)
    for t in range(long, len(prices)):
        answers[t] = moves[t - short : t].sum() / short / (moves[t - long : t].sum() / long)
    return answers


def crowd_readings(days, reports):
    """Where the position of four reports ago ranked, and how it has moved since."""
    history, back = RULES["crowd"]["history_weeks"], RULES["crowd"]["leaving_weeks"]
    answers = []
    for day, i in zip(days, follow(days, reports, same_day=True), strict=True):
        answers.append(None)
        if i is None or (day - reports[i][0]).days > RULES["decision"]["max_stale_days"]:
            continue
        past = reports[max(0, i - back - history + 1) : i - back + 1]
        if len(past) < history or (past[-1][1] - past[0][1]).days > 7 * history + 4:
            continue
        then = past[-1][2]
        rank = sum(net <= then for _, _, net in past) / history
        answers[-1] = (rank, reports[i][2] - then)
    return answers


def expected_vote(factor, reading, carry_vote):
    if reading is None:
        return 0
    if factor == "trend":
        buy, sell = (count >= 2 for count in reading)
    elif factor == "carry":
        line = RULES["carry"]["min_gap_pct"] + 1e-12
        buy, sell = reading > line, reading < -line
    elif factor == "value":
        line = RULES["value"]["min_gap"]
        buy, sell = log(1 + reading) < -line, log(1 + reading) > line
    elif factor == "storm":
        return -carry_vote if reading > RULES["storm"]["ratio"] else 0
    else:
        rank, change = reading
        line = RULES["crowd"]["extreme_pct"]
        buy, sell = rank < 1 - line and change > 0, rank > line and change < 0
    return int(buy) - int(sell)


# --- Reading the text back. Each check returns what is wrong, or an empty string. ---


def reading_problem(factor, text, truth, vote):
    """Every word is matched in full, so a changed word is a problem too."""
    if truth is None:
        return "" if text == "No current reading" else f"nothing to read, but: {text}"
    if factor == "trend":
        up, down = truth
        if text == "No direction won a majority":
            return "" if max(up, down) < 2 else f"up {up}, down {down}"
        match = re.fullmatch(r"(Up|Down) over (\d) of 3 periods", text)
        good = match and int(match[2]) == (up if match[1] == "Up" else down) >= 2
        return "" if good else f"up {up}, down {down}, but: {text}"
    if factor == "carry":
        if text == "Pays the same as the dollar":
            return "" if truth == 0 else f"gap {truth}"
        match = re.fullmatch(r"Pays (\d+\.\d\d)% (more|less) than the dollar", text)
        good = match and close(match[1], abs(truth), 2) and (match[2] == "more") == (truth > 0)
        line = RULES["carry"]["min_gap_pct"]
    elif factor == "value":
        pattern = r"(\d+\.\d\d)% (above|below) its five-year average after inflation"
        match = re.fullmatch(pattern, text)
        truth *= 100
        good = match and close(match[1], abs(truth), 2) and (match[2] == "above") == (truth > 0)
        line = None  # five percent in logs, which no two-decimal percentage can match exactly
    elif factor == "storm":
        match = re.fullmatch(r"Moves are (\d+\.\d\d(?:\d\d)?) times normal", text)
        good = match and close(match[1], truth, len(match[1].split(".")[1]))
        line = RULES["storm"]["ratio"]
    else:
        rank, change = truth
        pattern = r"Four reports ago, the net position ranked at (\d+\.\d)%"
        match = re.fullmatch(pattern + "( and has since risen| and has since fallen)?", text)
        after = {1: " and has since risen", -1: " and has since fallen", 0: None}[vote]
        truly_moved = change * vote > 0 or vote == 0
        good = match and close(match[1], rank * 100, 1) and match[2] == after and truly_moved
        truth = rank * 100
        line = RULES["crowd"]["extreme_pct"] * 100
        line = line if rank > 0.5 else 100 - line
    if not good:
        return f"should be {truth}, but: {text}"
    # A reader who compares the printed number with the rule must see the same vote.
    if line is not None and (float(match[1]) > line) != (abs(truth) > line + 1e-9):
        return f"rounded across the line: {text}"
    return ""


def close(printed, truth, digits):
    return abs(float(printed) - truth) <= 0.5 * 10**-digits + 1e-9


def tally_problem(text, votes):
    """'Two factors say buy, one says sell, two have no view.'"""
    said = {}
    for n, part in enumerate(text.removesuffix(".").lower().split(", ")):
        noun = r" factors?" if n == 0 else ""
        match = re.fullmatch(rf"(\w+)({noun}) (says?|has|have) (buy|sell|no view)", part)
        if not match:
            return f"cannot read: {part}"
        count = COUNTS[match[1]]
        verb = "ha" if match[4] == "no view" else "say"
        verb += {("ha", True): "s", ("ha", False): "ve", ("say", True): "s", ("say", False): ""}[
            verb, count == 1
        ]
        if match[3] != verb or (n == 0 and match[2].endswith("s") != (count > 1)):
            return f"wrong grammar: {part}"
        said[{"buy": 1, "sell": -1, "no view": 0}[match[4]]] = count
    return "" if said == dict(Counter(votes)) else f"votes are {votes}, but: {text}"


def sentence_problem(text, facts):
    match = re.fullmatch(r"(BUY|SELL|STAY OUT of) the ([\w ]+)\. ([\w ,]+\.) (.+)", text)
    if not match:
        return f"cannot read: {text}"
    answer, name, tally, reason = match.groups()
    if name != WORDS[facts["currency"]]:
        return f"wrong currency: {name}"
    if {"BUY": 1, "SELL": -1}.get(answer, 0) != facts["wanted_side"]:
        return f"wrong answer: {answer}"
    if problem := tally_problem(tally, facts["votes"]):
        return problem
    return "" if reason in true_reasons(facts) else f"not true: {reason}"


def true_reasons(facts):
    """Every reason that the raw prices, the votes and the earlier orders allow on that day."""
    net, held = sum(facts["votes"]), facts["held"]
    backed = held * net > 0
    enough = abs(net) >= RULES["decision"]["enter_votes"]
    if facts["past_stop"]:
        return ["The price hit the stop, so we must close."]
    if backed and facts["halving"]:
        return [
            "The vote still backs the open position. We halve it, because the balance has fallen "
            "too far from its best."
        ]
    if backed:
        return ["The vote still backs the open position."]
    closing = "The vote no longer backs the open position, so we close it."
    if not enough:
        return [closing if held else "We need a net two to open a position."]
    refused = []
    if facts["waiting"]:
        refused = ["We are waiting after a stop."]
    elif facts["down_today"]:
        refused = ["The daily loss limit blocks new positions."]
    elif facts["room"] < facts["full_size"] / 4:
        refused = ["The exposure limits leave too little room for this trade."]
    if refused:
        return [f"{closing} {text}" for text in refused] if held else refused
    if facts["room"] < facts["full_size"]:
        return ["The exposure limits cut the size of this trade."]
    return ["That reaches the net two we need to open a position."]


# --- Every development decision. ---


@pytest.fixture(scope="module")
def replay():
    return replay_period(RULES, "development")


@pytest.fixture(scope="module")
def raw():
    days, prices = read_prices()
    rates, cpi, positions = read_rates(), read_consumer_prices(), read_positions()
    storm = storm_readings(prices)
    table = {}
    for j, code in enumerate(CURRENCIES):
        table[code] = {
            "trend": trend_readings(prices[:, j]),
            "carry": carry_readings(days, rates[code], rates["USD"]),
            "value": value_readings(days, prices[:, j], cpi[code], cpi["USD"]),
            "storm": storm,
            "crowd": crowd_readings(days, positions[code]),
        }
    return days, prices, table


def raw_votes(readings):
    carry = expected_vote("carry", readings["carry"], 0)
    return tuple(expected_vote(f, readings[f], carry) for f in FACTORS)


def typical_move(prices):
    """The larger of two averages of squared daily moves, one with a quicker memory."""
    squared = np.log(prices[1:] / prices[:-1]) ** 2
    larger = np.zeros_like(prices)
    for half_life in RULES["sizing"]["vol_half_lives"]:
        keep = 0.5 ** (1 / half_life)
        average = squared[0]
        for t, today in enumerate(squared, 1):
            average = today if t == 1 else keep * average + (1 - keep) * today
            larger[t] = np.maximum(larger[t], average)
    return np.sqrt(larger)


@pytest.fixture(scope="module")
def cases(replay, raw):
    """One dictionary of facts per decision. Who held what is rebuilt from the orders alone."""
    days, prices, table = raw
    result = replay.result
    first = days.index(result.dates[0])
    stop_distance = typical_move(prices) * RULES["sizing"]["stop_sigmas"]
    limits, sizing = RULES["limits"], RULES["sizing"]
    held, line, waiting_until = {}, {}, dict.fromkeys(CURRENCIES, 0)
    at_half = set()  # positions opened at half size, or halved once already
    pending, best, was_below, found = [], 0.0, False, []
    for i in range(len(result.dates) - 1):
        t = first + i
        for code, side, stopped in pending:  # yesterday's orders are filled at today's price
            held.pop(code, None)
            if side:
                j = CURRENCIES.index(code)
                held[code] = side
                at_half = at_half | {code} if was_below else at_half - {code}
                line[code] = prices[t, j] * (1 - side * stop_distance[t - 1, j])
            if stopped:
                waiting_until[code] = t + limits["cooloff_days"]
        pending = []
        balance = result.equity[i]
        best = max(best, balance)
        below = balance <= best * (1 - limits["halve_drawdown"])
        today = result.decisions[i * 9 : i * 9 + 9]
        # Room is what the positions we keep, and the stronger new orders, have left over.
        used = {d.currency: d.weight for d in today if d.order in ("hold", "resize")}
        ranked = sorted(today, key=lambda d: -abs(sum(d.votes)))
        facts_today = {}
        for d in ranked:
            code, j = d.currency, CURRENCIES.index(d.currency)
            readings = {f: table[code][f][t] for f in FACTORS}
            votes = raw_votes(readings)
            side = 1 if sum(votes) > 0 else -1
            gross, dollar = sum(map(abs, used.values())), sum(used.values())
            size = min(
                sizing["planned_loss"] / stop_distance[t, j],
                sizing["stress_loss"] / sizing["stress_gap"][code],
                sizing["position_cap"],
            ) * (0.5 if below else 1)
            room = min(limits["gross"] - gross, limits["net_dollar"] - side * dollar)
            past = code in held and held[code] * (prices[t, j] - line[code]) <= 0
            facts_today[code] = {
                "day": days[t], "currency": code, "votes": votes, "readings": readings,
                "held": held.get(code, 0), "past_stop": past,
                "halving": below and not was_below and code not in at_half,
                "waiting": t < waiting_until[code], "room": room + 1e-12, "full_size": size,
                "down_today": i > 0
                and balance <= result.equity[i - 1] * (1 - limits["daily_loss"]),
                "wanted_side": (d.weight > 0) - (d.weight < 0),
            }  # fmt: skip
            if d.order == "open":
                used[code] = d.weight
            if d.order in ("open", "close"):
                pending.append((code, facts_today[code]["wanted_side"], past))
        if below and not was_below:
            at_half |= set(held)
        was_below = below
        found += [(d, facts_today[d.currency]) for d in today]
    return found


def test_the_test_covers_every_decision(replay, cases):
    result = replay.result
    assert len(cases) == (len(result.dates) - 1) * len(CURRENCIES) == len(result.decisions)
    assert cases[-1][0].day < END


def test_every_vote_is_right(cases):
    wrong = [(d.day, d.currency) for d, facts in cases if d.votes != facts["votes"]]
    assert wrong == []


def test_every_reading_is_true(replay, cases):
    first = replay.market.dates.index(replay.result.dates[0])
    problems = []
    for n, (d, facts) in enumerate(cases):
        numbers = replay.votes.reading[first + n // 9, n % 9]
        for factor, number, vote in zip(FACTORS, numbers, d.votes, strict=True):
            text = reading_text(factor, float(number), vote)
            if problem := reading_problem(factor, text, facts["readings"][factor], vote):
                problems.append(f"{d.day} {d.currency} {factor}: {problem}")
    assert problems == []


def test_every_sentence_is_true(cases):
    problems = []
    for d, facts in cases:
        if problem := sentence_problem(sentence(d, None, RULES), facts):
            problems.append(f"{d.day} {d.currency}: {problem}")
    assert problems == []


def flip_problem(text, facts):
    """Make the change the sentence describes, then count the votes again."""
    held = facts["held"]
    if facts["past_stop"]:
        only = "The price hit the stop, so we must close. "
        only += "Changing votes alone cannot change this decision."
        return "" if text == only else f"the stop decided, but: {text}"
    allowed = [""] + [
        reason + " "
        for reason in (
            "We are waiting after a stop.",
            "The daily loss limit blocks new positions.",
            "The exposure limits leave too little room for this trade.",
            "The exposure limits cut the size of this trade.",
        )
        if any(true.endswith(reason) for true in true_reasons(facts))
    ]
    risk = allowed[-1]
    if not text.startswith(risk):
        return f"the risk rule is missing: {text}"
    text = text.removeprefix(risk)
    if text == "Changing votes alone cannot open a position.":
        blocked = risk and not held and not facts["wanted_side"]
        return "" if blocked else f"votes could open it: {text}"
    # A tie closes either kind of position, so that sentence covers both. Check both halves.
    for side in (1, -1) if "we had sold" in text else (held,):
        try:
            votes, promised = apply_sentence(text, facts["votes"], side)
        except (AssertionError, ValueError, KeyError):
            return f"cannot read: {text}"
        now, _ = outcome(facts["votes"], side, RULES["decision"]["enter_votes"])
        then, _ = outcome(votes, side, RULES["decision"]["enter_votes"])
        if not promised == then != now:
            return f"the votes would say {then}, but: {text}"
    return ""


def test_every_change_of_mind_is_true(cases):
    problems = []
    for d, facts in cases:
        if problem := flip_problem(nearest_flip(d, RULES), facts):
            problems.append(f"{d.day} {d.currency}: {problem}")
    assert problems == []


# --- Planted errors. The checks above are only worth something if they notice these. ---


def swapped(text, a, b):
    return text.replace(a, "#").replace(b, a).replace("#", b)


def nudged(text):
    """Move the last digit of the first number by two. By one, 2.125 could still print as 2.13."""
    found = re.search(r"\d+\.?\d*", text)
    if not found:
        return text
    number = found[0]
    digits = len(number.partition(".")[2])
    return text.replace(number, f"{float(number) + 2 * 10**-digits:.{digits}f}", 1)


@pytest.mark.parametrize(
    ("factor", "spoil"),
    [
        ("trend", lambda text: swapped(text, "Up", "Down")),
        ("trend", nudged),
        ("carry", lambda text: swapped(text, "more", "less")),
        ("carry", nudged),
        ("value", lambda text: swapped(text, "above", "below")),
        ("value", nudged),
        ("storm", nudged),
        ("storm", lambda text: text.replace("normal", "usual")),
        ("crowd", nudged),
        ("crowd", lambda text: swapped(text, "risen", "fallen")),
        ("crowd", lambda text: "No current reading"),
    ],
)
def test_a_wrong_reading_is_caught(replay, cases, factor, spoil):
    first = replay.market.dates.index(replay.result.dates[0])
    k = FACTORS.index(factor)
    tried = missed = 0
    for n, (d, facts) in enumerate(cases):
        number = float(replay.votes.reading[first + n // 9, n % 9, k])
        text = reading_text(factor, number, d.votes[k])
        if text != "No current reading" and spoil(text) != text:
            tried += 1
            missed += not reading_problem(
                factor, spoil(text), facts["readings"][factor], d.votes[k]
            )
    assert tried > 100 and missed == 0


def test_printing_the_log_gap_as_a_percent_is_caught(replay, cases, monkeypatch):
    monkeypatch.setattr("showwork.explain.expm1", lambda gap: gap)
    with pytest.raises(AssertionError, match="value: should be"):
        test_every_reading_is_true(replay, cases)


@pytest.mark.parametrize(
    "spoil",
    [
        lambda text: swapped(text, "BUY", "SELL"),
        lambda text: text.replace("STAY OUT of", "BUY"),
        lambda text: swapped(text, "krona", "krone"),
        lambda text: text.replace("say buy", "say sell"),
        lambda text: text.replace("have no view", "has no view"),
        lambda text: swapped(text, "Two", "Three"),
        lambda text: text.replace("still backs", "no longer backs"),
        lambda text: text.replace("so we close it", "so we keep it"),
        lambda text: text.replace("a net two", "a net three"),
        lambda text: text.replace("hit the stop", "missed the stop"),
        lambda text: text.replace("too little room", "enough room"),
        lambda text: text.replace("We are waiting after a stop.", "The daily loss limit acted."),
        lambda text: re.sub(r" We halve it.*", "", text),
    ],
)
def test_a_wrong_sentence_is_caught(cases, spoil):
    tried = missed = 0
    for d, facts in cases:
        text = sentence(d, None, RULES)
        if spoil(text) != text:
            tried += 1
            missed += not sentence_problem(spoil(text), facts)
    assert tried > 0 and missed == 0


@pytest.mark.parametrize(
    "spoil",
    [
        lambda text: text.replace("would say BUY", "would say SELL"),
        lambda text: text.replace("would say STAY OUT", "would say BUY"),
        lambda text: swapped(text, "voted buy", "voted sell"),
        lambda text: text.replace("We are waiting after a stop. ", ""),
        lambda text: text.replace("The price hit the stop, so we must close. ", ""),
    ],
)
def test_a_wrong_change_of_mind_is_caught(cases, spoil):
    tried = missed = 0
    for d, facts in cases:
        text = nearest_flip(d, RULES)
        if spoil(text) != text:
            tried += 1
            missed += not flip_problem(spoil(text), facts)
    assert tried > 0 and missed == 0
