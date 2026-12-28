"""An order desk that can say no. It is a simulation: no broker, no account, no network.

The fault drills in `showwork.drills` find a fault afterwards, in the books. The desk reads an
order before it goes out. It runs eleven checks in a fixed order, and the first one that fails
stops the order. Nothing in this file can place a real order.

A closing order is special. The published system never blocks an exit, so the stop switch, a
large price move, the number of orders and the daily loss limit do not hold a closing order back.
The desk stops a closing order only when the order itself is wrong: a wrong day, side, size or
price, a repeat, or more units than the account holds.

The limits come from rules.toml. Two are not there, and neither was fitted to the orders. The most
orders in a day is two for each currency, because a day can close a position and open the opposite
one. The record and the account must agree to a hundredth of a unit, the last digit we keep.
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Callable, Iterator
from dataclasses import asdict, dataclass, field, replace
from datetime import date
from itertools import groupby
from math import floor, isfinite

import numpy as np

from lab import PERIODS
from showwork.study import Replay, replay_period
from showwork.types import CURRENCIES, Order

SAME = 0.01  # units. Both books are kept to two digits.
STALE_DAYS = 5  # a stale order goes out one to five fixings late
BAD_DAY = 0.02  # the loss planted before "an order after a bad day"

PASS, STOP, LET = "pass", "stop", "let"  # "let" means: would stop a new position, not a close
Verdict = tuple[str, str]


@dataclass(frozen=True)
class Ticket:
    """One order, as the system hands it to the desk."""

    id: str
    kind: str  # "open", or "close" for all or half of a position
    currency: str
    side: str  # "BUY" or "SELL"
    units: float
    price: float | None  # dollars for one unit, as the system sees it now
    decided: date

    @property
    def signed(self) -> float:
        return self.units if self.side == "BUY" else -self.units


@dataclass(frozen=True)
class State:
    """What the desk knows by itself when an order arrives."""

    today: date
    last: date  # the fixing before today
    balance: float  # at the last fixing
    before: float  # one fixing earlier
    stopped: bool  # the stop switch
    sent: tuple[str, ...]  # today's orders. An older one already fails the check of the day.
    prices: dict[str, float]  # at the last fixing
    record: dict[str, float]  # signed units, from the orders we sent
    account: dict[str, float]  # signed units, as the broker's side shows them


@dataclass(frozen=True)
class Limits:
    cap: float
    daily_loss: float
    jumps: dict[str, float]
    most_orders: int = 2 * len(CURRENCIES)

    @classmethod
    def of(cls, rules: dict) -> Limits:
        sizing = rules["sizing"]
        return cls(sizing["position_cap"], rules["limits"]["daily_loss"], sizing["stress_gap"])


@dataclass(frozen=True)
class Answer:
    steps: tuple[Verdict, ...]  # up to and including the check that stopped it
    stopped_by: str | None
    alarm: bool  # the stop switch goes on

    @property
    def reason(self) -> str | None:
        return self.steps[-1][1] if self.stopped_by else None


def _day(day: date) -> str:
    return f"{day.day} {day:%b} {day.year}"


def _units(x: float) -> str:
    return f"{floor(abs(x) + 0.5):,}"


def _side_units(x: float) -> str:
    return f"{_units(x)} units{' short' if x < 0 else ''}"


def _share(x: float) -> str:
    return f"{floor(x * 1000 + 0.5) / 10:,.1f}%"


def _hold(ticket: Ticket, why: str) -> Verdict:
    if ticket.kind == "close":
        return LET, f"{why} Closing is still allowed."
    return STOP, f"{why} No new position may open."


def _usable(x: float | None) -> bool:
    return x is not None and isfinite(x) and x > 0


def _switch(ticket: Ticket, desk: State, limits: Limits) -> Verdict:
    return _hold(ticket, "The stop switch is on.") if desk.stopped else (PASS, "It is off.")


def _right_day(ticket: Ticket, desk: State, limits: Limits) -> Verdict:
    if ticket.decided == desk.last:
        return PASS, f"It was decided at the last fixing, on {_day(desk.last)}."
    return STOP, (
        f"It was decided on {_day(ticket.decided)}. "
        f"Only a decision from the last fixing, on {_day(desk.last)}, may go out."
    )


def _numbers(ticket: Ticket, desk: State, limits: Limits) -> Verdict:
    if ticket.side not in ("BUY", "SELL") or not _usable(ticket.units):
        return STOP, "The side must be BUY or SELL, and the units a number above zero."
    return PASS, "The side and the units make sense."


def _price(ticket: Ticket, desk: State, limits: Limits) -> Verdict:
    if not _usable(ticket.price):
        return STOP, "There is no usable price."
    return PASS, "There is a price above zero."


def _move(ticket: Ticket, desk: State, limits: Limits) -> Verdict:
    last = desk.prices.get(ticket.currency)
    if not _usable(last):
        return _hold(ticket, "There is no earlier price to compare with.")
    most = limits.jumps[ticket.currency]
    # The same number for a rise and for the fall that undoes it.
    move = max(ticket.price / last, last / ticket.price) - 1
    text = f"The price is {_share(move)} away from the last fixing."
    if move <= most:
        return PASS, f"{text} The most is {_share(most)}."
    return _hold(ticket, f"{text} The most is {_share(most)}.")


def _repeat(ticket: Ticket, desk: State, limits: Limits) -> Verdict:
    if ticket.id in desk.sent:
        return STOP, "An order with this number already went out today."
    return PASS, "This order number is new."


def _cap(ticket: Ticket, desk: State, limits: Limits) -> Verdict:
    if ticket.kind == "close":
        return PASS, "This limit is for new positions."
    held = desk.record.get(ticket.currency, 0.0) + ticket.signed
    share = abs(held) * ticket.price / desk.balance
    text = (
        f"The position would be {_share(share)} of the balance. The most is {_share(limits.cap)}."
    )
    return (PASS if share <= limits.cap else STOP), text


def _held(ticket: Ticket, desk: State, limits: Limits) -> Verdict:
    if ticket.kind != "close":
        return PASS, "This order opens a position, so there is nothing to compare."
    held = desk.record.get(ticket.currency, 0.0)
    if not held:
        return STOP, f"We hold no {ticket.currency}, so there is nothing to close."
    side = "SELL" if held > 0 else "BUY"
    if ticket.side != side:
        return STOP, f"This position is closed with a {side}, not with a {ticket.side}."
    if ticket.units > abs(held) + SAME:
        return STOP, f"The order is for {_units(ticket.units)} units. We hold only {_units(held)}."
    return PASS, "It closes no more than we hold."


def _count(ticket: Ticket, desk: State, limits: Limits) -> Verdict:
    if len(desk.sent) < limits.most_orders:
        return PASS, f"This is order {len(desk.sent) + 1} today. The most is {limits.most_orders}."
    return _hold(ticket, f"{len(desk.sent)} orders already went out today. That is the most.")


def _loss(ticket: Ticket, desk: State, limits: Limits) -> Verdict:
    most = _share(limits.daily_loss)
    if desk.balance > desk.before * (1 - limits.daily_loss):
        return PASS, f"The account did not lose {most} at the last fixing."
    lost = _share(1 - desk.balance / desk.before)
    return _hold(ticket, f"The account lost {lost} at the last fixing. The limit is {most}.")


def _account(ticket: Ticket, desk: State, limits: Limits) -> Verdict:
    for currency in CURRENCIES:
        ours, theirs = desk.record.get(currency, 0.0), desk.account.get(currency, 0.0)
        if abs(ours - theirs) > SAME:
            break
    else:
        return PASS, "The account and our record agree."
    why = (
        f"For {currency}, the account shows {_side_units(theirs)} "
        f"and our record shows {_side_units(ours)}."
    )
    there = desk.account.get(ticket.currency, 0.0)
    # A close may never sell or buy back more than is really there.
    if ticket.kind == "close" and (there * ticket.signed >= 0 or ticket.units > abs(there) + SAME):
        return STOP, f"{why} This order would close more than the account holds."
    return _hold(ticket, why)


@dataclass(frozen=True)
class Check:
    id: str
    name: str
    run: Callable[[Ticket, State, Limits], Verdict]
    alarm: bool = False  # anything but a pass turns the stop switch on


CHECKS = (
    Check("switch", "The stop switch", _switch),
    Check("day", "The right day", _right_day),
    Check("numbers", "The side and the units", _numbers),
    Check("price", "A usable price", _price),
    Check("move", "The price move", _move),
    Check("repeat", "The order number", _repeat),
    Check("cap", "The position cap", _cap),
    Check("held", "The position we hold", _held),
    Check("count", "The number of orders", _count),
    Check("loss", "The daily loss", _loss, alarm=True),
    Check("account", "The match with the account", _account, alarm=True),
)


def ask(ticket: Ticket, desk: State, limits: Limits) -> Answer:
    """Run the checks in order. The first one that fails decides."""
    steps, alarm = [], False
    for check in CHECKS:
        verdict, reason = check.run(ticket, desk, limits)
        steps.append((verdict, reason))
        alarm = alarm or (check.alarm and verdict != PASS)
        if verdict == STOP:
            return Answer(tuple(steps), check.id, alarm)
    return Answer(tuple(steps), None, alarm)


def _add(held: dict[str, float], ticket: Ticket) -> dict[str, float]:
    """The units held after this order. A closed position leaves the list."""
    after = round(held.get(ticket.currency, 0.0) + ticket.signed, 2)
    rest = {c: units for c, units in held.items() if c != ticket.currency}
    return {**rest, ticket.currency: after} if after else rest


def after(ticket: Ticket, desk: State) -> State:
    """The order went out and filled. Both books show it."""
    return replace(
        desk,
        sent=(*desk.sent, ticket.id),
        record=_add(desk.record, ticket),
        account=_add(desk.account, ticket),
    )


@dataclass(frozen=True)
class Real:
    """One order that the published system really made, and the desk at that moment."""

    period: str
    order: str  # "open", "close" or "resize", as the decision says
    ticket: Ticket
    desk: State
    row: int  # of the fill, in the period's fixings
    fee: float  # dollars for one unit
    next_move: float | None  # change of the price from this fixing to the next one


def real_orders(replay: Replay, rules: dict) -> Iterator[Real]:
    """Every order of a period in the order it would go out: exits, cuts, then new positions."""
    market, result, costs = replay.market, replay.result, rules["costs"]
    first = market.dates.index(result.dates[0])
    turn = {Order.CLOSE: 0, Order.RESIZE: 1, Order.OPEN: 2}
    held: dict[str, float] = {}
    for i, (day, decisions) in enumerate(groupby(result.decisions, key=lambda d: d.day)):
        if day != result.dates[i]:
            raise ValueError(f"Expected decisions for {result.dates[i]}, not {day}")
        orders = sorted((d for d in decisions if d.order in turn), key=lambda d: turn[d.order])
        if not orders:
            continue
        today = result.dates[i + 1]
        balance = float(result.equity[i])
        prices, now = market.price[first + i], market.price[first + i + 1]
        later = market.price[first + i + 2] if i + 2 < len(result.dates) else None
        early = costs["early_multiplier"] if today <= costs["early_until"] else 1.0
        desk = State(
            today=today,
            last=day,
            balance=round(balance, 2),
            before=round(float(result.equity[max(i - 1, 0)]), 2),
            stopped=False,
            sent=(),
            prices={c: float(p) for c, p in zip(CURRENCIES, prices, strict=True) if isfinite(p)},
            record=held,
            account=held,
        )
        for d in orders:
            j = CURRENCIES.index(d.currency)
            if d.order == Order.OPEN:
                signed = d.weight * balance / prices[j]
            else:
                signed = -desk.record[d.currency] / (2 if d.order == Order.RESIZE else 1)
            kind = "open" if d.order == Order.OPEN else "close"
            ticket = Ticket(
                id=f"{day}-{d.currency}-{kind}",
                kind=kind,
                currency=d.currency,
                side="BUY" if signed > 0 else "SELL",
                units=round(abs(float(signed)), 2),
                price=float(now[j]) if isfinite(now[j]) else None,
                decided=day,
            )
            fee = float(now[j]) * costs["one_way_bp"][d.currency] / 10_000 * early
            move = None if later is None else float(later[j] - now[j])
            yield Real(replay.period, d.order.value, ticket, desk, i + 1, fee, move)
            desk = after(ticket, desk)
        held = desk.record


Planted = tuple[Ticket, State]


def _units_for(ticket: Ticket, wrong: float) -> Ticket:
    """The system also sizes the order from the wrong price, so the value looks right."""
    units = round(ticket.units * ticket.price / wrong, 2)
    return replace(ticket, price=wrong, units=units)


def _twice(real: Real, limits: Limits, rng: np.random.Generator) -> Planted:
    return real.ticket, after(real.ticket, real.desk)


def _renumbered(real: Real, limits: Limits, rng: np.random.Generator) -> Planted:
    again = replace(real.ticket, id=f"{real.ticket.id}-again")
    return again, after(real.ticket, real.desk)


def _tenfold(real: Real, limits: Limits, rng: np.random.Generator) -> Planted:
    return replace(real.ticket, units=round(real.ticket.units * 10, 2)), real.desk


def _decimal(real: Real, limits: Limits, rng: np.random.Generator) -> Planted:
    return _units_for(real.ticket, real.ticket.price * float(rng.choice((10, 0.1)))), real.desk


def _upside_down(real: Real, limits: Limits, rng: np.random.Generator) -> Planted:
    return _units_for(real.ticket, 1 / real.ticket.price), real.desk


def _no_price(real: Real, limits: Limits, rng: np.random.Generator) -> Planted:
    return replace(real.ticket, price=None), real.desk


def _other_side(real: Real, limits: Limits, rng: np.random.Generator) -> Planted:
    side = "SELL" if real.ticket.side == "BUY" else "BUY"
    return replace(real.ticket, side=side), real.desk


def _off_by_one(real: Real, limits: Limits, rng: np.random.Generator) -> Planted:
    currency = real.ticket.currency
    units = real.desk.account.get(currency, 0.0) + float(rng.choice((-1, 1)))
    return real.ticket, replace(real.desk, account={**real.desk.account, currency: round(units, 2)})


def _switched_off(real: Real, limits: Limits, rng: np.random.Generator) -> Planted:
    return real.ticket, replace(real.desk, stopped=True)


def _bad_day(real: Real, limits: Limits, rng: np.random.Generator) -> Planted:
    before = round(real.desk.balance / (1 - BAD_DAY), 2)
    return real.ticket, replace(real.desk, before=before)


def _half_again(real: Real, limits: Limits, rng: np.random.Generator) -> Planted:
    return replace(real.ticket, units=round(real.ticket.units * 1.5, 2)), real.desk


def _loop(real: Real, limits: Limits, rng: np.random.Generator) -> Planted:
    """Open, close, open, close, each with a new number, until the desk says no."""
    ticket, desk, n = real.ticket, real.desk, 1
    while ask(ticket, desk, limits).stopped_by is None:
        desk = after(ticket, desk)
        n += 1
        side = "SELL" if ticket.side == "BUY" else "BUY"
        kind = "close" if ticket.kind == "open" else "open"
        ticket = replace(ticket, id=f"{real.ticket.id}-{n}", side=side, kind=kind)
    return ticket, desk


@dataclass(frozen=True)
class Fault:
    id: str
    name: str
    what: str
    plant: Callable[[Real, Limits, np.random.Generator], Planted] | None  # None: a late order
    kinds: tuple[str, ...] = ("open",)
    # Does the fault change what is traded, so that the next fixing puts a price on it?
    priced: bool = False
    again: bool = False  # the right order also went out

    @property
    def made_for_a_check(self) -> bool:
        """Built to break one check, so the desk cannot miss it. It shows that the check works."""
        return self.id in MADE_FOR_A_CHECK


MADE_FOR_A_CHECK = frozenset(
    ("twice", "decimal", "no_price", "wrong_close", "stale", "account", "loop", "switch", "bad_day")
)
BOTH = ("open", "close")
# This list was written before any of it was run.
FAULTS = (
    Fault("twice", "The same order twice", "It comes back with the same number.", _twice, BOTH,
          priced=True, again=True),
    Fault("renumbered", "The same order, new number", "It comes back with a new number.",
          _renumbered, BOTH, priced=True, again=True),
    Fault("tenfold", "Ten times too large", "One zero too many in the units.", _tenfold, BOTH,
          priced=True),
    Fault("decimal", "A moved decimal point", "The price is ten times too high or too low, and "
          "the size was worked out from it.", _decimal, priced=True),
    Fault("upside_down", "A price upside down", "Units for one dollar instead of dollars for one "
          "unit, and the size was worked out from it.", _upside_down, priced=True),
    Fault("no_price", "A missing price", "The order has no price.", _no_price, BOTH),
    Fault("wrong_close", "A close on the wrong side", "It makes the position larger.",
          _other_side, ("close",), priced=True),
    Fault("stale", "An old order", "It goes out one to five fixings late.", None, BOTH),
    Fault("account", "One unit apart", "The account shows one unit more or less than our record.",
          _off_by_one),
    Fault("loop", "A runaway loop", "It opens and closes the same position again and again.",
          _loop),
    Fault("switch", "The stop switch is on", "A person stopped all trading.", _switched_off),
    Fault("bad_day", "The day after a bad day", "The account lost 2% at the last fixing.",
          _bad_day),
    Fault("half_again", "Half as large again", "The units are one and a half times what we "
          "wanted.", _half_again, priced=True),
    Fault("wrong_open", "A new position on the wrong side", "It buys where we wanted to sell, or "
          "sells where we wanted to buy.", _other_side, priced=True),
)  # fmt: skip


def plant(
    fault: Fault, real: Real, dates: tuple[date, ...], limits: Limits, rng: np.random.Generator
) -> Planted:
    if fault.plant:
        return fault.plant(real, limits, rng)
    late = real.row + int(rng.integers(1, STALE_DAYS + 1))
    return real.ticket, replace(real.desk, today=dates[late], last=dates[late - 1])


def extra_result(fault: Fault, real: Real, wrong: Ticket) -> float:
    """What the fault adds by the next fixing, in dollars: price change less fees.

    It compares the units that the fault would trade with the units we wanted. It leaves out
    interest, and it lets the fault live for one fixing only.
    """
    wanted = real.ticket.signed
    traded = wanted + wrong.signed if fault.again else wrong.signed
    fees = (abs(wrong.signed) if fault.again else abs(traded) - abs(wanted)) * real.fee
    return (traded - wanted) * real.next_move - fees


def _fitting(pool: list[Real], kinds: tuple[str, ...]) -> list[Real]:
    """Every real order that the fault fits. A sample of 200 once hid the nine that got through."""
    return [real for real in pool if real.ticket.kind in kinds]


def try_fault(
    fault: Fault, pool: list[Real], dates: dict, limits: Limits, rng: np.random.Generator
) -> dict:
    """Plant one fault in many real orders and count what the desk did."""
    by, results, missed, got_out = Counter(), [], 0, []
    drawn = _fitting(pool, fault.kinds)
    for real in drawn:
        ticket, desk = plant(fault, real, dates[real.period], limits, rng)
        answer = ask(ticket, desk, limits)
        by[answer.stopped_by] += 1
        missed += answer.stopped_by is None
        if fault.priced:
            dollars = extra_result(fault, real, ticket)
            results.append((dollars / real.desk.balance, dollars))
        if fault.id == "loop":
            sent = len(desk.sent) - len(real.desk.sent)
            got_out.append((sent, (sent - 1) * real.ticket.units * real.fee))
    worst = min(results) if results else None
    return {
        "id": fault.id,
        "name": fault.name,
        "what": fault.what,
        "made_for_a_check": fault.made_for_a_check,
        "planted": len(drawn),
        "stopped": len(drawn) - missed,
        "missed": missed,
        "by": [{"check": c.id, "count": by[c.id]} for c in CHECKS if by[c.id]],
        "next_fixing": worst
        and {
            "lost": sum(share < 0 for share, _ in results),
            "worst": round(worst[1], 2),
            "worst_share": round(worst[0], 5),
        },
        "got_out": {
            "most": max(n for n, _ in got_out),
            "worst_cost": round(max(cost for _, cost in got_out), 2),
        }
        if got_out
        else None,
    }


def exits(pool: list[Real], limits: Limits, rng: np.random.Generator) -> list[dict]:
    """The same three conditions that stop a new position, met by closing orders."""
    rows = []
    for fault in FAULTS:
        if fault.id not in ("switch", "bad_day", "account"):
            continue
        answers = [
            ask(*fault.plant(real, limits, rng), limits) for real in _fitting(pool, ("close",))
        ]
        sent = sum(a.stopped_by is None for a in answers)
        rows.append({"id": fault.id, "planted": len(answers), "sent": sent})
    return rows


def run_real(orders: list[Real], limits: Limits) -> dict:
    """The desk against every order of one period, and how near the orders came to a limit.

    Each order meets the account as the published system had it. If the switch goes on, we assume
    that a person looks and turns it off before the next fixing.
    """
    by, alarms, on = Counter(), set(), False
    today = None
    value, move = (0.0, None), (0.0, None)
    for real in orders:
        ticket, desk = real.ticket, real.desk
        if desk.today != today:
            today, on = desk.today, False
        answer = ask(ticket, replace(desk, stopped=on), limits)
        by[answer.stopped_by] += 1
        if answer.alarm:
            on = True
            alarms.add(today)
        if ticket.kind == "open":
            value = max(value, (ticket.units * ticket.price / desk.balance, ticket.id))
        last = desk.prices[ticket.currency]
        moved = max(ticket.price / last, last / ticket.price) - 1
        move = max(move, (moved / limits.jumps[ticket.currency], real))
    kinds = Counter(real.order for real in orders)
    ticket, last = move[1].ticket, move[1].desk.prices[move[1].ticket.currency]
    return {
        "orders": len(orders),
        "opened": kinds["open"],
        "closed": kinds["close"],
        "halved": kinds["resize"],
        "stopped": len(orders) - by[None],
        "by": [{"check": c.id, "count": by[c.id]} for c in CHECKS if by[c.id]],
        "alarms": [day.isoformat() for day in sorted(alarms)],
        "largest_value": round(value[0], 4),
        "largest_move": {
            "currency": ticket.currency,
            "date": move[1].desk.today.isoformat(),
            "move": round(max(ticket.price / last, last / ticket.price) - 1, 4),
            "limit": limits.jumps[ticket.currency],
        },
        "most_in_a_day": max(Counter(real.desk.today for real in orders).values()),
    }


def to_try(practice: list[Real], final: list[Real]) -> list[tuple[str, Real]]:
    """Five real orders for the page, picked by a rule and not by how they turned out."""

    def share(real: Real) -> float:
        return real.ticket.units * real.ticket.price / real.desk.balance

    opened = [r for r in final if r.order == "open"]
    closed = [r for r in final if r.order == "close"]
    return [
        ("The largest new position", max(opened, key=share)),
        ("The smallest new position", min(opened, key=share)),
        ("The price nearest to one dollar", min(opened, key=lambda r: abs(r.ticket.price - 1))),
        ("The largest close", max(closed, key=share)),
        ("The first cut to half size", next(r for r in practice if r.order == "resize")),
    ]


def _plain(thing: Ticket | State) -> dict:
    row = asdict(thing)
    return {k: v.isoformat() if isinstance(v, date) else v for k, v in row.items()} | (
        {"sent": list(thing.sent)} if isinstance(thing, State) else {}
    )


def _changed(new: dict, old: dict) -> dict:
    return {key: value for key, value in new.items() if value != old[key]}


def _want(answer: Answer) -> dict:
    """What the page's own copy of the checks must also say."""
    return {
        "verdicts": "".join(verdict[0] for verdict, _ in answer.steps),
        "stopped_by": answer.stopped_by,
        "reason": answer.reason,
        "alarm": answer.alarm,
    }


def examples(
    picked: list[tuple[str, Real]], dates: dict, limits: Limits, rng: np.random.Generator
) -> list[dict]:
    rows = []
    for name, real in picked:
        ticket, desk = _plain(real.ticket), _plain(real.desk)
        answer = ask(real.ticket, real.desk, limits)
        faults = {}
        for fault in FAULTS:
            # A close with the switch on is worth trying too, so the kinds are wider here.
            wide = fault.id in ("switch", "bad_day", "account")
            if real.ticket.kind not in (BOTH if wide else fault.kinds):
                continue
            wrong, state = plant(fault, real, dates[real.period], limits, rng)
            faults[fault.id] = {
                "ticket": _changed(_plain(wrong), ticket),
                "desk": _changed(_plain(state), desk),
                "want": _want(ask(wrong, state, limits)),
            }
        rows.append(
            {
                "name": name,
                "order": real.order,
                "ticket": ticket,
                "desk": desk,
                "want": _want(answer) | {"reasons": [reason for _, reason in answer.steps]},
                "faults": faults,
            }
        )
    return rows


@dataclass(frozen=True)
class Edge:
    """A made-up order right at a limit, so that both copies of the checks agree there too."""

    name: str
    ticket: dict = field(default_factory=dict)
    desk: dict = field(default_factory=dict)


def _edges() -> list[dict]:
    ticket = Ticket("a", "open", "EUR", "BUY", 1000.0, 1.0, date(2020, 1, 2))
    desk = State(
        date(2020, 1, 3), date(2020, 1, 2), 10_000.0, 10_000.0, False, (), {"EUR": 1.0}, {}, {}
    )
    close = {"kind": "close", "side": "SELL"}
    long = {"record": {"EUR": 1000.0}, "account": {"EUR": 1000.0}}
    full = tuple(str(n) for n in range(2 * len(CURRENCIES)))
    return [
        {"name": e.name, "ticket": replace(ticket, **e.ticket), "desk": replace(desk, **e.desk)}
        for e in (
            Edge("exactly at the cap", {"units": 3000.0}),
            Edge("just over the cap", {"units": 3000.01}),
            Edge("a second order that together passes the cap", {"units": 2500.0}, long),
            Edge("exactly at the daily loss", {}, {"balance": 9850.0}),
            Edge("just under the daily loss", {}, {"balance": 9850.01}),
            Edge("the last order allowed today", {}, {"sent": full[1:]}),
            Edge("one order too many", {}, {"sent": full}),
            Edge("a close after too many orders", close, long | {"sent": full}),
            Edge("no units", {"units": 0.0}),
            Edge("a side that does not exist", {"side": "HOLD"}),
            Edge("a price of zero", {"price": 0.0}),
            Edge("no earlier price", {}, {"prices": {}}),
            Edge("a close after a large price move", close | {"price": 0.5}, long),
            Edge("nothing to close", close),
            Edge("a close of half", close | {"units": 500.0}, long),
            Edge("a close too large", close | {"units": 1001.0}, long),
            Edge("a close while the account holds more", close,
                 long | {"account": {"EUR": 1001.0}}),
            Edge("a close while the account holds less", close, long | {"account": {"EUR": 999.0}}),
            Edge("a close while the account holds the opposite", close,
                 long | {"account": {"EUR": -1000.0}}),
            Edge("another currency does not agree", {}, {"account": {"JPY": 5.0}}),
            Edge("decided today", {"decided": date(2020, 1, 3)}),
        )
    ]  # fmt: skip


def page(rules: dict) -> dict:
    limits = Limits.of(rules)
    seed = rules["evidence"]["seed"]
    replays = {period: replay_period(rules, period) for period in PERIODS}
    dates = {period: replay.result.dates for period, replay in replays.items()}
    orders = {period: list(real_orders(replay, rules)) for period, replay in replays.items()}
    # A fault needs a next fixing for its result, and a few later ones for the stale order.
    pool = [
        real
        for period, rows in orders.items()
        for real in rows
        if real.row + STALE_DAYS < len(dates[period])
    ]
    picked = to_try(orders["development"], orders["final"])
    return {
        "seed": seed,
        "limits": asdict(limits),
        "checks": [{"id": check.id, "name": check.name} for check in CHECKS],
        "real": {period: run_real(rows, limits) for period, rows in orders.items()},
        "faults": [
            try_fault(fault, pool, dates, limits, np.random.default_rng([seed, n]))
            for n, fault in enumerate(FAULTS)
        ],
        "exits": exits(pool, limits, np.random.default_rng([seed, 100])),
        "orders": examples(picked, dates, limits, np.random.default_rng([seed, 101])),
        "edges": [
            {
                "name": edge["name"],
                "ticket": _plain(edge["ticket"]),
                "desk": _plain(edge["desk"]),
                "want": _want(ask(edge["ticket"], edge["desk"], limits)),
            }
            for edge in _edges()
        ],
    }
