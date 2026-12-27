"""Follow one trade from start to finish, in seven steps and one lesson.

Which trades are told is decided by fixed rules, so the same code works on years nobody has seen.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from math import isfinite

from showwork.explain import NAMES, reading_text
from showwork.study import Replay
from showwork.types import CURRENCIES, FACTORS, Decision, Order, Trade

BEFORE = 20  # daily prices drawn before the decision
PRICED_PER = {"JPY": 100}  # one yen is about a cent, so its price is shown for a hundred
SAY = {1: "buy", 0: "no view", -1: "sell"}


# --- Which trades to tell ---


def against_plan(trade: Trade) -> float:
    """The result as a multiple of the loss we planned for. -1 means exactly the planned loss."""
    return trade.net_pnl / trade.planned_loss


def middle(values: list):
    """The value in the middle. With an even count, the lower of the two."""
    return sorted(values)[(len(values) - 1) // 2]


def most_ordinary(trades: list[Trade], days_held: dict[Trade, int]) -> Trade:
    """Held for the usual time, and in the middle of those when results are put in order."""
    usual = middle(list(days_held.values()))
    alike = sorted((t for t in trades if days_held[t] == usual), key=against_plan)
    return alike[(len(alike) - 1) // 2]


def choose(trades: tuple[Trade, ...], dates: tuple[date, ...]) -> list[tuple[str, str, Trade]]:
    """Up to three trades, each with the rule that picked it. A trade is told only once."""
    row = {day: i for i, day in enumerate(dates)}
    days_held = {t: row[t.closed] - row[t.opened] for t in trades}
    planned = [t for t in trades if t.planned_loss > 0]
    losses = [t for t in planned if t.net_pnl < 0]
    gains = [t for t in trades if t.net_pnl > 0]
    rank = f"the most of all {len(trades):,} trades" if len(trades) > 1 else "in the only trade"
    picked = []
    if losses:
        worst = min(losses, key=against_plan)
        why = f"It lost {share_of_plan(worst)}, {rank}."
        picked.append(("The largest loss against its plan", why, worst))
    if gains:
        best = max(gains, key=lambda t: t.net_pnl)
        why = f"It made {dollars(best.net_pnl)}, {rank}."
        picked.append(("The largest gain", why, best))
    if planned:
        held = {t: days_held[t] for t in planned}
        ordinary = most_ordinary(planned, held)
        why = (
            f"The middle trade was held for {trading_days(held[ordinary])}. "
            f"Of the trades held that long, this one had the middle result."
        )
        picked.append(("The most ordinary trade", why, ordinary))
    told = []
    for name, why, trade in picked:
        if trade not in [earlier for _, _, earlier in told]:
            told.append((name, why, trade))
    return told


# --- Words and numbers ---


def dollars(amount: float) -> str:
    return f"${abs(amount):,.0f}"


def day_text(day: date) -> str:
    return f"{day.day} {day:%b %Y}"


def trading_days(count: int) -> str:
    return f"{count:,} trading day" if count == 1 else f"{count:,} trading days"


def votes_text(count: int) -> str:
    return f"{count} vote" if count == 1 else f"{count} votes"


def share_of_plan(trade: Trade) -> str:
    times = abs(against_plan(trade))
    if times < 0.005:
        return "under 1% of the planned loss"
    return (
        f"{times:.2f} times the planned loss" if times >= 1 else f"{times:.0%} of the planned loss"
    )


def is_level(trade: Trade) -> bool:
    """Nothing gained or lost, to the nearest dollar."""
    return round(trade.net_pnl) == 0


def joined(names: list[str]) -> str:
    return names[0] if len(names) == 1 else f"{', '.join(names[:-1])} and {names[-1]}"


# --- The facts of one trade ---


@dataclass(frozen=True)
class Case:
    """Everything the seven steps need. Lists hold one entry per daily price while it was open."""

    trade: Trade
    name: str
    opening: Decision
    closing: Decision  # the last decision before the position was closed
    readings: list[str]
    balance: float  # when we decided
    size_factor: float
    decided_price: float
    last_price_before_exit: float
    dates: list[date]
    profit: list[float]  # from the price alone, since we opened
    interest: float
    markup: float
    stop: float
    rules: dict

    @property
    def buying(self) -> bool:
        return self.trade.side > 0

    def price(self, value: float) -> str:
        return f"${value * PRICED_PER.get(self.trade.currency, 1):.4f}"


def collect(replay: Replay, trade: Trade, rules: dict) -> Case:
    market, result = replay.market, replay.result
    start = market.dates.index(result.dates[0])
    opened, closed = market.dates.index(trade.opened), market.dates.index(trade.closed)
    j = CURRENCIES.index(trade.currency)

    def decision(row):
        return result.decisions[(row - start) * len(CURRENCIES) + j]

    opening = decision(opened - 1)
    units, profit, interest, markup = trade.units, [0.0], 0.0, 0.0
    for t in range(opened + 1, closed + 1):
        change = market.price[t, j] - market.price[t - 1, j]
        profit.append(profit[-1] + trade.side * units * float(change))
        nights = (market.dates[t] - market.dates[t - 1]).days
        lent = units * float(market.price[t - 1, j]) * nights / 36_500
        interest += trade.side * lent * float(market.rate[t - 1, j] - market.usd_rate[t - 1])
        markup += lent * rules["costs"]["financing_markup_pct"]
        if market.dates[t] in trade.halvings:
            units /= 2
    distance = trade.planned_loss / (trade.units * trade.entry)
    readings = [
        reading_text(factor, float(value), vote)
        for factor, value, vote in zip(
            FACTORS, replay.votes.reading[opened - 1, j], opening.votes, strict=True
        )
    ]
    return Case(
        trade,
        NAMES[trade.currency],
        opening,
        opening if closed == opened else decision(closed - 1),
        readings,
        float(result.equity[opened - 1 - start]),
        float(result.size_factor[opened - 1 - start]),
        float(market.price[opened - 1, j]),
        float(market.price[closed - 1, j]),
        list(market.dates[opened : closed + 1]),
        profit,
        interest,
        markup,
        trade.entry * (1 - trade.side * distance),
        rules,
    )


# --- The seven steps ---


def why(case: Case) -> str:
    side = case.trade.side
    parts = [f"This is what we knew on {day_text(case.opening.day)}."]
    for vote in (side, -side, 0):
        names = [f.title() for f, v in zip(FACTORS, case.opening.votes, strict=True) if v == vote]
        if names:
            parts.append(f"{joined(names)} {'had' if vote == 0 else 'said'} {SAY[vote]}.")
    lead = abs(case.opening.net_votes)
    parts.append(
        f"{SAY[side].title()} was ahead by {votes_text(lead)}. "
        f"We need {case.rules['decision']['enter_votes']}."
    )
    if not case.buying:
        parts.append(f"Selling gains if the {case.name} falls against the US dollar.")
    return " ".join(parts)


def plan(case: Case) -> str:
    opening, trade = case.opening, case.trade
    size = abs(opening.weight)
    away = trade.planned_loss / (trade.units * trade.entry)
    jump = case.rules["sizing"]["stress_gap"][trade.currency]
    parts = [
        f"{'Buy' if case.buying else 'Sell'} {dollars(size * case.balance)} worth, "
        f"{size:.1%} of our balance."
    ]
    if case.size_factor < 1:
        parts.append("That is half the normal size, because the whole balance had fallen.")
    if opening.gate == "CUT_TO_FIT":
        parts.append("It was cut further, because other trades had used most of the room.")
    parts.append(
        f"If the price {'falls' if case.buying else 'rises'} {away:.1%}, get out. "
        "That is the stop line. "
        f"Getting out there would lose about {dollars(trade.planned_loss)}."
    )
    parts.append(
        "What could go wrong: we see one price a day, so it can jump past the line. "
        f"A sudden {jump:.0%} jump would lose about {dollars(opening.stress_loss * case.balance)}."
    )
    return " ".join(parts)


def filled(case: Case) -> str:
    trade = case.trade
    waiting = trade.side * trade.units * (case.decided_price - trade.entry)
    did = "bought" if case.buying else "sold"
    parts = [
        f"We {did} at the next daily price, {case.price(trade.entry)} on {day_text(trade.opened)}.",
        f"It was {case.price(case.decided_price)} when we decided.",
    ]
    if round(waiting):
        effect = "saved" if waiting > 0 else "cost"
        parts.append(f"The wait {effect} us {dollars(waiting)}.")
    parts.append(f"The stop line is at {case.price(case.stop)}.")
    if trade.currency in PRICED_PER:
        parts.append(f"These are prices for {PRICED_PER[trade.currency]} {case.name}.")
    return " ".join(parts)


def held(case: Case) -> str:
    days = len(case.dates) - 1
    if days == 0:
        return "The test ended on the same day, so the price had no time to move."
    if days == 1:
        parts = ["We kept it for 1 trading day, so the price moved only once."]
    else:
        parts = [f"We kept it for {trading_days(days)}."]
        high, low = max(case.profit), min(case.profit)
        parts.append("Counting the price alone:")
        if round(high) > 0:
            parts.append(
                f"at best we were {dollars(high)} ahead, "
                f"on {day_text(case.dates[case.profit.index(high)])};"
            )
        else:
            parts.append("we were never ahead;")
        if round(low) < 0:
            parts.append(
                f"at worst we were {dollars(low)} behind, "
                f"on {day_text(case.dates[case.profit.index(low)])}."
            )
        else:
            parts.append("we were never behind.")
    for day in case.trade.halvings:
        parts.append(f"On {day_text(day)} we halved it, because the whole balance had fallen.")
    return " ".join(parts)


def closed(case: Case) -> str:
    trade, last = case.trade, case.closing
    seen = f"On {day_text(last.day)}"
    limits = case.rules["limits"]
    if trade.exit_reason == "end of test":
        return (
            f"The test ended on {day_text(trade.closed)}, so we closed it at that day's price, "
            f"{case.price(trade.exit)}. The system had not chosen to close it."
        )
    if trade.exit_reason == "stop":
        price, line = case.price(case.last_price_before_exit), case.price(case.stop)
        where = "at" if price == line else "past"
        reason = f"{seen} the price was {price}, {where} the stop line at {line}."
    elif trade.exit_reason == "drawdown":
        reason = (
            f"{seen} our whole balance was {limits['flat_drawdown']:.0%} or more below its best, "
            "so every trade had to close."
        )
    elif trade.exit_reason == "retired":
        reason = (
            f"{seen} our whole balance was {limits['retire_drawdown']:.0%} or more below its best "
            "ever, so the system closed everything and stopped for good."
        )
    else:
        reason = f"{seen}, {votes_changed(case)}"
    did = "sold" if case.buying else "bought it back"
    text = (
        f"{reason} We {did} at the next daily price, {case.price(trade.exit)} "
        f"on {day_text(trade.closed)}."
    )
    if last.order == Order.OPEN:
        text += " We also opened a new trade the other way."
    return text


def votes_changed(case: Case) -> str:
    changes = [
        f"{factor.title()} had moved from {SAY[old]} to {SAY[new]}"
        for factor, old, new in zip(FACTORS, case.opening.votes, case.closing.votes, strict=True)
        if old != new
    ]
    net = case.closing.net_votes
    if net == 0:
        now = "Buy and sell were level"
    else:
        now = f"{SAY[1 if net > 0 else -1].title()} was ahead by {votes_text(abs(net))}"
    return f"{joined(changes)}. {now}, so the votes no longer backed our trade."


def bill(case: Case) -> list[dict]:
    """Four lines in whole cents that add up to the net result.

    Each line is rounded by itself, so the price line takes any cent left over.
    """
    trade = case.trade
    net = round(trade.net_pnl, 2)
    others = [
        ("Interest gap between the two currencies", round(case.interest, 2)),
        ("Daily charge for keeping it open", -round(case.markup, 2)),
        (f"Charge on {2 + len(trade.halvings)} orders", -round(trade.costs, 2)),
    ]
    price = round(net - sum(amount for _, amount in others), 2)
    # Adding zero turns -0.0 into 0.0.
    return [
        {"name": name, "amount": amount + 0.0}
        for name, amount in [("Price change", price), *others]
    ]


def compared(case: Case) -> str:
    trade = case.trade
    amount = dollars(trade.net_pnl)
    if is_level(trade):
        result = "We ended level."
    elif trade.planned_loss <= 0:
        result = f"We {'made' if trade.net_pnl > 0 else 'lost'} {amount}."
    elif trade.net_pnl > 0:
        result = f"We made {amount}. That is {share_of_plan(trade)}."
    else:
        result = f"We lost {amount}. That is {share_of_plan(trade)}."
    text = f"We planned to lose about {dollars(trade.planned_loss)} at the stop line. {result}"
    if trade.exit_reason == "stop":
        before, after = case.profit[-2], case.profit[-1]
        effect = "added" if after < before else "gave back"
        text += (
            f" By the day it reached the line, the price had cost us {dollars(before)}. "
            f"Waiting for the next price {effect} {dollars(after - before)}."
        )
    return text


# --- The lesson ---


def lesson(case: Case) -> str:
    """The first line that is true for this trade. The order is part of the rule."""
    trade = case.trade
    if trade.exit_reason == "end of test":
        return "The test stopped before this trade did, so its result is not finished."
    if trade.exit_reason in ("drawdown", "retired"):
        return "One trade is never alone: losses elsewhere can close it."
    if is_level(trade):
        return f"We ended level: the charges took the {dollars(before_charges(case))} we had made."
    return lesson_of_a_gain(case) if trade.net_pnl > 0 else lesson_of_a_loss(case)


def before_charges(case: Case) -> float:
    return case.trade.price_pnl + case.interest


def lesson_of_a_gain(case: Case) -> str:
    trade = case.trade
    if trade.price_pnl <= 0:
        return "The price went against us, and the interest paid for it."
    if trade.exit_reason == "stop":
        return "The price came back while we waited to get out. That was luck, not the plan."
    if trade.net_pnl > trade.planned_loss > 0:
        return (
            "Patience paid here: we stayed in until the votes changed, "
            f"and the gain covered {against_plan(trade):.1f} planned losses."
        )
    return "One small gain does not prove that the reason was right."


def lesson_of_a_loss(case: Case) -> str:
    trade = case.trade
    if -trade.net_pnl > trade.planned_loss:
        if trade.exit_reason == "stop":
            return "A stop line tells us when to get out. It does not promise the price."
        return "A planned loss is an aim, not a promise. A price can jump, and charges come on top."
    if before_charges(case) > 0:
        return (
            f"Being right was not enough: we made {dollars(before_charges(case))} before charges, "
            f"and the charges were {dollars(case.markup + trade.costs)}."
        )
    if trade.exit_reason == "stop":
        return "The stop line did its job: the loss stayed inside the plan."
    return (
        "Losing trades are normal. This loss stayed inside the plan, "
        "because the votes changed before the price reached the stop line."
    )


# --- The file the page reads ---


def shown_prices(replay: Replay, case: Case) -> tuple[list[str], list[float | None]]:
    """Daily prices from shortly before the decision to the close. A missing price is None."""
    market, per = replay.market, PRICED_PER.get(case.trade.currency, 1)
    first = max(0, market.dates.index(case.opening.day) - BEFORE)
    last = market.dates.index(case.trade.closed)
    column = market.price[first : last + 1, CURRENCIES.index(case.trade.currency)] * per
    days = [day.isoformat() for day in market.dates[first : last + 1]]
    return days, [round(float(p), 6) if isfinite(p) else None for p in column]


def tell(replay: Replay, trade: Trade, rules: dict) -> dict:
    case = collect(replay, trade, rules)
    per = PRICED_PER.get(trade.currency, 1)
    days, prices = shown_prices(replay, case)
    did = "bought" if case.buying else "sold"
    net = round(trade.net_pnl, 2)
    end = "ended level" if is_level(trade) else f"{'made' if net > 0 else 'lost'} {dollars(net)}"
    return {
        "id": f"{case.opening.day.isoformat()}-{trade.currency}",
        "title": f"We {did} the {case.name} and {end}",
        "currency": trade.currency,
        "side": "BUY" if case.buying else "SELL",
        "decided": case.opening.day.isoformat(),
        "opened": trade.opened.isoformat(),
        "closed": trade.closed.isoformat(),
        "votes": list(case.opening.votes),
        "readings": case.readings,
        "steps": [
            {"title": f"Why we {did}", "text": why(case)},
            {"title": "The plan, and what could go wrong", "text": plan(case)},
            {"title": "The order", "text": filled(case)},
            {"title": "While we held it", "text": held(case)},
            {"title": "Why we closed it", "text": closed(case)},
            {"title": "The bill", "text": "These lines add up to the result, to the cent."},
            {"title": "Plan and result", "text": compared(case)},
        ],
        "bill": bill(case),
        "net_pnl": net,
        "planned_loss": round(trade.planned_loss, 2),
        "lesson": lesson(case),
        "per": per,
        "entry": round(trade.entry * per, 6),
        "stop": round(case.stop * per, 6),
        "exit": round(trade.exit * per, 6),
        "dates": days,
        "prices": prices,
    }


def stories(replay: Replay, rules: dict) -> list[dict]:
    chosen = choose(replay.result.trades, replay.result.dates)
    return [
        {"picked": name, "why_picked": reason, **tell(replay, trade, rules)}
        for name, reason, trade in chosen
    ]
