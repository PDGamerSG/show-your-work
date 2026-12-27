"""Where did the money go, and did the safety rules help?

All of this was added after the development result was known. It explains a result.
It never changes a trade, a rule or a verdict.
"""

from __future__ import annotations

from datetime import date
from functools import partial
from itertools import combinations

import numpy as np

from .audit import check_books
from .engine import prepare, run
from .evidence import block_bootstrap, fair_shares, fake_rank, in_batches, offsets
from .rules import with_changes
from .types import CURRENCIES, FACTORS, Gate, Order, Votes

LABEL = "Looked at after the development result, not promised in advance."
LINES = ("price", "interest", "costs", "markup", "net")

# Far enough away that no fall and no price can reach it. A power of two, so that
# multiplying and dividing by it leaves every position size exactly the same.
OUT_OF_REACH = 2.0**20


def unsigned(amount: float) -> str:
    """Dollars without a sign. The sentence around it says made, lost, took or left."""
    return f"${abs(amount):,.0f}"


def daily_profit(result) -> np.ndarray:
    return np.diff(result.equity, prepend=result.equity[0])


# --- The money bridge


def financing_markup(result, rules: dict) -> float:
    """The markup alone, rebuilt from the exposure held into each fixing."""
    days = np.diff([day.toordinal() for day in result.dates])
    held = result.gross[:-1] * result.equity[:-1]
    return float((held * days).sum() * rules["costs"]["financing_markup_pct"] / 36_500)


def money_bridge(result, rules: dict) -> dict[str, float]:
    """Four lines that add up to the net result. Money paid out is negative."""
    markup = financing_markup(result, rules)
    return {
        "price": float(result.price_pnl.sum()),
        # The ledger books interest after the markup, so the markup is put back here.
        "interest": float(result.carry_pnl.sum()) + markup,
        "costs": -float(result.costs.sum()),
        "markup": -markup,
        "net": float(result.equity[-1] - result.equity[0]),
    }


def money_answer(bridge: dict[str, float], trades: int) -> str:
    if trades == 0:
        return "No money moved. The system never traded."
    price, interest, net = bridge["price"], bridge["interest"], bridge["net"]
    earned = price + interest
    if round(earned) == 0:
        before = "The trades broke even before charges."
    else:
        before = f"The trades {'made' if earned > 0 else 'lost'} {unsigned(earned)} before charges."
    if round(net) == 0:
        after = "nothing was left"
    else:
        after = f"{unsigned(net)} was {'left' if net > 0 else 'lost in all'}"
    charges = unsigned(bridge["costs"] + bridge["markup"])
    return (
        f"{before} Charges took {charges}, so {after}. "
        f"Price moves {'made' if price >= 0 else 'lost'} {unsigned(price)} and "
        f"interest {'brought in' if interest >= 0 else 'cost'} {unsigned(interest)}."
    )


def replay_every_mix(market, votes, rules, start, end) -> dict:
    """All 32 mixes of the five factors, without account limits."""
    prepared = prepare(market, rules)
    replays = {}
    for size in range(len(FACTORS) + 1):
        for names in combinations(FACTORS, size):
            result = run(
                market,
                votes,
                rules,
                start,
                end,
                factors=names,
                account_limits=False,
                prepared=prepared,
            )
            check_books(market, result, rules)
            replays[frozenset(names)] = result
    return replays


def factor_bridges(replays: dict, rules: dict) -> dict:
    """Split each line of the bridge between the factors with fair shares.

    The rows add up to `total`, the replay without account limits. That is not the
    headline result, which includes the limits.
    """
    bridges = {group: money_bridge(result, rules) for group, result in replays.items()}
    shares = {
        line: fair_shares({group: bridge[line] for group, bridge in bridges.items()})
        for line in LINES
    }
    rows = [
        {"factor": name, "name": name.title(), **{line: shares[line][name] for line in LINES}}
        for name in FACTORS
    ]
    return {"answer": factors_answer(rows), "rows": rows, "total": bridges[frozenset(FACTORS)]}


def factors_answer(rows: list[dict]) -> str:
    best = max(rows, key=lambda row: row["net"])
    worst = min(rows, key=lambda row: row["net"])
    made = f"{best['name']} made the most, {unsigned(best['net'])}."
    lost = f"{worst['name']} lost the most, {unsigned(worst['net'])}."
    if round(best["net"]) <= 0:
        made = "No factor made money."
    if round(worst["net"]) >= 0:
        lost = "No factor lost money."
    return f"{made} {lost}"


# --- The whole system against its fakes


def shift_all_votes(votes: Votes, offset: int, rows: slice) -> Votes:
    """Move all five votes together. The factors still agree as before, on the wrong dates."""
    vote, reading = votes.vote.copy(), votes.reading.copy()
    vote[rows] = np.roll(vote[rows], offset, axis=0)
    reading[rows] = np.roll(reading[rows], offset, axis=0)
    return Votes(vote, reading)


def fake_profits(shifts: list[int], *, market, votes, rules, start, end, rows) -> list[float]:
    """The profit of the whole system for each shift."""
    prepared = prepare(market, rules)
    profits = []
    for shift in shifts:
        moved = shift_all_votes(votes, shift, rows)
        fake = run(market, moved, rules, start, end, account_limits=False, prepared=prepared)
        profits.append(float(fake.equity[-1] - fake.equity[0]))
    return profits


def system_answer(beaten: int, fakes: int, p: float, trades: int) -> str:
    if trades == 0:
        return "The system never traded, so there is nothing to compare."
    if p <= 0.05:
        meaning = "That is hard to put down to luck."
    elif beaten * 2 > fakes:
        meaning = "That is not enough to rule out luck."
    else:
        meaning = "At least half did as well or better, so we see no sign that the timing helped."
    return (
        f"We moved all five votes to the wrong dates, {fakes} times. "
        f"The real dates beat {beaten} of them. {meaning}"
    )


def system_against_fakes(real, market, votes, rules, start, end, *, workers=None) -> dict:
    """`real` is the replay of all five votes without account limits."""
    first = market.dates.index(real.dates[0])
    rows = slice(first, first + len(real.dates))
    shifts = offsets(len(real.dates), rules).tolist()
    job = partial(
        fake_profits, market=market, votes=votes, rules=rules, start=start, end=end, rows=rows
    )
    profits = np.concatenate(in_batches(job, shifts, workers))
    net = float(real.equity[-1] - real.equity[0])
    beaten, p = fake_rank(net, profits)
    return {
        "label": LABEL,
        "answer": system_answer(beaten, len(profits), p, len(real.trades)),
        "beaten": beaten,
        "fakes": len(profits),
        "real_net": net,
        "middle_fake": float(np.median(profits)),
    }


# --- Did the safety rules help?


def rule_words(rules: dict) -> dict[str, tuple[str, str]]:
    limits = rules["limits"]
    half, pause = limits["halve_drawdown"], limits["flat_drawdown"]
    return {
        "stop": ("The stop", "Closes a trade that moves too far the wrong way."),
        "drawdown": (
            "The drawdown rule",
            f"Halves positions after a {half:.0%} fall and pauses after a {pause:.0%} fall.",
        ),
        "daily_monthly": (
            "The daily and monthly limits",
            "Refuse new trades after a bad day or a bad month.",
        ),
    }


def rules_without(rules: dict) -> dict[str, dict]:
    """A changed copy of the rules for each safety rule, with that one rule off."""
    sizing = rules["sizing"]
    return {
        # Position size is planned loss divided by stop distance. Moving both keeps sizes equal.
        "stop": with_changes(
            rules,
            **{
                "sizing.stop_sigmas": sizing["stop_sigmas"] * OUT_OF_REACH,
                "sizing.planned_loss": sizing["planned_loss"] * OUT_OF_REACH,
            },
        ),
        "drawdown": with_changes(
            rules,
            **{"limits.halve_drawdown": OUT_OF_REACH, "limits.flat_drawdown": OUT_OF_REACH},
        ),
        "daily_monthly": with_changes(
            rules, **{"limits.daily_loss": OUT_OF_REACH, "limits.monthly_loss": OUT_OF_REACH}
        ),
    }


def days_with_gate(result, *gates: Gate) -> int:
    """Days on which the gate closed or refused at least one trade."""
    return len({decision.day for decision in result.decisions if decision.gate in gates})


def plural(count: int, one: str) -> str:
    return f"{count:,} {one}" if count == 1 else f"{count:,} {one}s"


def rule_use(result) -> dict[str, tuple[int, str]]:
    """How often each rule acted in the real run, and what it did."""
    if result.trades and not result.decisions:
        raise ValueError("Replay with keep_decisions=True to count how often a rule acted.")
    stops = sum(trade.exit_reason == "stop" for trade in result.trades)
    halved = sum(len(trade.halvings) for trade in result.trades)
    # Nine decisions a day, so decision i was made on day i // 9.
    small_days = (result.size_factor < 1).tolist()
    opened_small = sum(
        decision.order == Order.OPEN and small_days[i // len(CURRENCIES)]
        for i, decision in enumerate(result.decisions)
    )
    paused = days_with_gate(result, Gate.DRAWDOWN_PAUSE)
    refused = days_with_gate(result, Gate.DAILY_LOSS, Gate.MONTHLY_LOSS)
    pause = f"The pause acted on {plural(paused, 'day')}." if paused else "It never had to pause."
    return {
        "stop": (stops, f"Closed {plural(stops, 'trade')}."),
        "drawdown": (
            halved + opened_small + paused,
            f"Halved {plural(halved, 'open position')} and opened {opened_small:,} "
            f"at half size. {pause}",
        ),
        "daily_monthly": (refused, f"Refused new trades on {plural(refused, 'day')}."),
    }


def choose_word(times_used: int, low: float, high: float) -> str:
    """The rule for the word. `low` and `high` are the likely range of the rule's effect."""
    if times_used == 0:
        return "never used"
    if low > 0:
        return "helped"
    if high < 0:
        return "hurt"
    return "can't tell"


def rules_answer(rows: list[dict]) -> str:
    if all(row["word"] == "never used" for row in rows):
        return "No rule ever had to act."
    sentences = []
    for word in ("helped", "hurt"):
        names = [row["name"] for row in rows if row["word"] == word]
        sentences += [f"{name} {word}." for name in names]
    return " ".join(sentences) or "No rule clearly helped or hurt."


def check_rules(result, market, votes, rules, start, end) -> list[dict]:
    """Replay with one safety rule off at a time and compare with the real run."""
    replays = {}
    for name, changed in rules_without(rules).items():
        replays[name] = run(market, votes, changed, start, end)
        check_books(market, replays[name], changed)

    # Daily dollars as a share of the first balance, so the days add up to the
    # difference between the two total returns.
    first = result.equity[0]
    gains = np.column_stack(
        [(daily_profit(result) - daily_profit(other)) / first for other in replays.values()]
    )
    low, high, _ = block_bootstrap(gains, rules)
    use, words = rule_use(result), rule_words(rules)
    rows = []
    for i, (name, other) in enumerate(replays.items()):
        times_used, what_it_did = use[name]
        effect_low, effect_high = float(low[i] * len(gains)), float(high[i] * len(gains))
        rows.append(
            {
                "rule": name,
                "name": words[name][0],
                "what_it_does": words[name][1],
                "what_it_did": what_it_did if times_used else "It never had to act.",
                "times_used": times_used,
                "return_with": float(result.equity[-1] / first - 1),
                "return_without": float(other.equity[-1] / first - 1),
                "effect_low": effect_low,
                "effect_high": effect_high,
                "word": choose_word(times_used, effect_low, effect_high),
            }
        )
    return rows


# --- Storm, one storm at a time


def storm_episodes(dates, stormy, gain) -> dict:
    """Split Storm's gain between the separate runs of stormy days.

    A vote fills at the next fixing and earns its first price move at the one after.
    So a storm's gain starts one fixing after its first day and ends two after its last.
    Everything else is `between`: trades still open once the storm has passed.
    """
    episodes = []
    for start in range(len(dates)):
        if not stormy[start] or (start > 0 and stormy[start - 1]):
            continue
        end = start
        while end + 1 < len(dates) and stormy[end + 1]:
            end += 1
        episodes.append(
            {
                "from": dates[start].isoformat(),
                "to": dates[end].isoformat(),
                "days": end - start + 1,
                "gain": float(gain[start + 1 : end + 3].sum()),
            }
        )
    total = float(gain.sum())
    between = total - sum(episode["gain"] for episode in episodes)
    return {"total": total, "between": between, "episodes": episodes}


def storm_answer(storms: dict) -> str:
    episodes = storms["episodes"]
    if not episodes:
        return "There were no stormy days, so Storm never voted."
    count = plural(len(episodes), "storm")
    total = storms["total"]
    if round(total) == 0:
        whole = f"Over {count}, Storm's votes changed nothing overall."
    else:
        end = "better" if total > 0 else "worse"
        whole = f"Over {count}, Storm's votes left the system {unsigned(total)} {end} off."
    best = max(episodes, key=lambda episode: episode["gain"])
    if round(best["gain"]) <= 0:
        return f"{whole} No storm made money."
    if len(episodes) == 1:
        return whole
    day = date.fromisoformat(best["from"])
    gain = unsigned(best["gain"])
    return f"{whole} The best storm, which began on {day.day} {day:%B %Y}, made {gain}."


# --- Everything together


def review_money(market, votes, result, rules, start, end, *, workers=None) -> dict:
    """`result` is the real run, with its decisions kept."""
    bridge = money_bridge(result, rules)
    replays = replay_every_mix(market, votes, rules, start, end)
    full = replays[frozenset(FACTORS)]
    without_storm = replays[frozenset(FACTORS) - {"storm"}]

    first = market.dates.index(full.dates[0])
    storm_votes = votes.vote[first : first + len(full.dates), :, FACTORS.index("storm")]
    storms = storm_episodes(
        full.dates, storm_votes.any(axis=1), daily_profit(full) - daily_profit(without_storm)
    )
    rules_rows = check_rules(result, market, votes, rules, start, end)
    return {
        "label": LABEL,
        "answer": money_answer(bridge, len(result.trades)),
        "bridge": bridge,
        "factors": factor_bridges(replays, rules),
        "system": system_against_fakes(full, market, votes, rules, start, end, workers=workers),
        "rules": {"answer": rules_answer(rules_rows), "rows": rules_rows},
        "storms": {"answer": storm_answer(storms), **storms},
    }
