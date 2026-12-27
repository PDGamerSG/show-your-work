"""Replay daily fixings. Only the next fixing can fill today's decisions."""

from bisect import bisect_left, bisect_right
from copy import deepcopy
from dataclasses import dataclass
from datetime import date
from itertools import pairwise
from math import isfinite

import numpy as np

from .risk import Ladder, entry_gate, room, stop_hit, wanted_size
from .types import CURRENCIES, FACTORS, Action, Decision, Gate, Market, Order, Result, Trade, Votes

STARTING_EQUITY = 1_000_000.0


def volatility(price: np.ndarray, half_lives: list[float]) -> np.ndarray:
    """Start each series at its first squared log return. Skip gaps in the quotes."""
    logs = np.log(np.where(price > 0, price, np.nan))
    squared = np.diff(logs, axis=0) ** 2
    highest = np.zeros_like(logs)
    for half_life in half_lives:
        decay = 0.5 ** (1 / half_life)
        for j, series in enumerate(squared.T.tolist()):
            variance = None
            for t, change in enumerate(series, 1):
                if isfinite(change):
                    if variance is None:
                        variance = change
                    else:
                        variance = decay * variance + (1 - decay) * change
                if variance is not None and variance > highest[t, j]:
                    highest[t, j] = variance
    return np.sqrt(highest)


@dataclass(slots=True)
class Prepared:
    """Per-unit amounts that can be reused while the market and rules stay fixed."""

    market: Market
    sizing: dict
    costs: dict
    price: list
    change: list
    long_carry: list
    short_carry: list
    fee: list
    distance: list
    sizes: list


def prepare(market: Market, rules: dict) -> Prepared:
    """Prepare once for many sets of votes on the same read-only market."""
    sizing, costs = rules["sizing"], rules["costs"]
    dates = market.dates
    if any(a >= b for a, b in pairwise(dates)):
        raise ValueError("Fixing dates must be in increasing order")
    shape = (len(dates), len(CURRENCIES))
    if (
        market.price.shape != shape
        or market.rate.shape != shape
        or market.usd_rate.shape != shape[:1]
    ):
        raise ValueError("Prices and rates do not match the fixing dates and currencies")
    price = np.where(np.isfinite(market.price) & (market.price > 0), market.price, np.nan)
    vol = volatility(price, sizing["vol_half_lives"])
    sizes = [
        [wanted_size(v, c, sizing) for c, v in zip(CURRENCIES, row, strict=True)]
        for row in vol.tolist()
    ]

    spread = np.array([costs["one_way_bp"][c] for c in CURRENCIES]) / 10_000
    fee = price * spread
    fee[: bisect_right(dates, costs["early_until"])] *= costs["early_multiplier"]

    # Interest and financing for the next interval use only today's published rates.
    days = np.array([(b - a).days for a, b in pairwise(dates)])
    notional_days = price[:-1] * days[:, None] / 36_500
    gap = market.rate[:-1] - market.usd_rate[:-1, None]
    markup = costs["financing_markup_pct"]
    return Prepared(
        market,
        deepcopy(sizing),
        deepcopy(costs),
        price.tolist(),
        np.diff(price, axis=0).tolist(),
        (notional_days * (gap - markup)).tolist(),
        (notional_days * (-gap - markup)).tolist(),
        fee.tolist(),
        (vol * sizing["stop_sigmas"]).tolist(),
        sizes,
    )


@dataclass(slots=True)
class _Position:
    opened: date
    entry: float
    units: float  # signed
    distance: float
    costs: float
    price_pnl: float = 0.0
    carry_pnl: float = 0.0
    halvings: tuple[date, ...] = ()
    reduced: bool = False  # already at half size, so never halved again

    def close(self, currency, day, price, reason):
        original = abs(self.units) * 2 ** len(self.halvings)
        return Trade(
            currency,
            1 if self.units > 0 else -1,
            self.opened,
            day,
            self.entry,
            price,
            original,
            self.price_pnl,
            self.carry_pnl,
            self.costs,
            self.price_pnl + self.carry_pnl - self.costs,
            original * self.entry * self.distance,
            reason,
            self.halvings,
        )


class _Book:
    def __init__(self, data: Prepared, rules: dict, cost_multiple: float):
        self.data = data
        self.rules = rules
        self.cost_multiple = cost_multiple
        self.held: dict[int, _Position] = {}
        self.trades: list[Trade] = []
        self.cool_until = [0] * len(CURRENCIES)
        self.exits: dict[int, str] = {}
        self.halve = False
        self.reduced = False
        self.openings: dict[int, float] = {}

    def _close(self, t, j, reason, closed):
        position = self.held.pop(j)
        fee = abs(position.units) * self.data.fee[t][j] * self.cost_multiple
        position.costs += fee
        closed.append((j, position, reason))
        if reason == "stop":
            self.cool_until[j] = t + self.rules["limits"]["cooloff_days"]
        return fee

    def _fill_orders(self, t, previous_equity, last):
        data = self.data
        day = data.market.dates[t]
        costs = 0.0
        closed = []
        for j, reason in self.exits.items():
            costs += self._close(t, j, reason, closed)
        if self.halve:
            for j, position in self.held.items():
                if position.reduced:
                    continue
                position.units *= 0.5
                position.reduced = True
                position.halvings += (day,)
                fee = abs(position.units) * data.fee[t][j] * self.cost_multiple
                position.costs += fee
                costs += fee
        for j, weight in self.openings.items():
            price = data.price[t][j]
            if not isfinite(price):
                raise ValueError(f"Missing fill price for {CURRENCIES[j]} on {day}")
            # Units use the ordered weight, equity and price at decision, not the fill price.
            units = weight * previous_equity / data.price[t - 1][j]
            fee = abs(units) * data.fee[t][j] * self.cost_multiple
            self.held[j] = _Position(
                day, price, units, data.distance[t - 1][j], fee, reduced=self.reduced
            )
            costs += fee
        if last:
            for j in list(self.held):
                costs += self._close(t, j, "end of test", closed)
        return costs, closed

    def settle(self, t, previous_equity, last):
        data = self.data
        day = data.market.dates[t]
        # Today's fills do not earn the price change or interest on the way here.
        overnight = [(j, p, p.units) for j, p in self.held.items()]
        costs, closed = self._fill_orders(t, previous_equity, last)
        price_pnl = carry_pnl = 0.0
        for j, position, units in overnight:
            change = units * data.change[t - 1][j]
            carry = data.long_carry if units > 0 else data.short_carry
            interest = abs(units) * carry[t - 1][j]
            if not isfinite(change) or not isfinite(interest):
                raise ValueError(f"Missing price or rate for open {CURRENCIES[j]} on {day}")
            position.price_pnl += change
            position.carry_pnl += interest
            price_pnl += change
            carry_pnl += interest

        for j, position, reason in closed:
            self.trades.append(position.close(CURRENCIES[j], day, data.price[t][j], reason))
        return price_pnl, carry_pnl, costs

    def plan_exits(self, t, net, equity, gate):
        """Count only positions that will remain after exits and cuts."""
        self.exits.clear()
        self.openings.clear()
        gross = dollar = 0.0
        prices = self.data.price[t]
        threshold = self.rules["decision"]["exit_votes"]
        for j, position in self.held.items():
            side = 1 if position.units > 0 else -1
            if gate == Gate.RETIRED:
                self.exits[j] = "retired"
            elif gate == Gate.DRAWDOWN_PAUSE:
                self.exits[j] = "drawdown"
            elif stop_hit(side, position.entry, prices[j], position.distance):
                self.exits[j] = "stop"
            elif side * net[j] <= threshold:
                self.exits[j] = "votes"
            else:
                weight = position.units * prices[j] / equity
                if self.halve and not position.reduced:
                    weight *= 0.5
                gross += abs(weight)
                dollar += weight
        return gross, dollar

    def decide(self, t, net, equity, factor, gate):
        gross, dollar = self.plan_exits(t, net, equity, gate)
        threshold = self.rules["decision"]["enter_votes"]
        candidates = [
            j
            for j, vote in enumerate(net)
            if abs(vote) >= threshold and (j not in self.held or self.exits.get(j) == "votes")
        ]
        candidates.sort(key=lambda j: -abs(net[j]))  # Stable ties keep CURRENCIES order.
        gates = {}
        for j in candidates:
            reason = entry_gate(self.data.price[t][j], gate, t < self.cool_until[j])
            if reason == Gate.OK:
                side = 1 if net[j] > 0 else -1
                wanted, _ = self.data.sizes[t][j]
                weight, reason = room(wanted * factor, side, gross, dollar, self.rules["limits"])
                if weight:
                    self.openings[j] = side * weight
                    gross += weight
                    dollar += side * weight
            gates[j] = reason
        return gates

    def record(self, t, votes, equity, gates):
        for j, currency in enumerate(CURRENCIES):
            gate = gates.get(j, Gate.OK)
            order, weight, limit, planned = Order.NONE, 0.0, "", 0.0
            if j in self.openings:
                order = Order.OPEN
                weight = self.openings[j]
                limit = self.data.sizes[t][j][1]
                planned = abs(weight) * self.data.distance[t][j]
            elif j in self.exits:
                order = Order.CLOSE
                if self.exits[j] == "stop":
                    gate = Gate.STOP_LOSS
                elif self.exits[j] == "retired":
                    gate = Gate.RETIRED
                elif self.exits[j] == "drawdown":
                    gate = Gate.DRAWDOWN_PAUSE
            elif j in self.held:
                position = self.held[j]
                resize = self.halve and not position.reduced
                order = Order.RESIZE if resize else Order.HOLD
                units = position.units * (0.5 if resize else 1)
                weight = units * self.data.price[t][j] / equity
                planned = abs(units) * position.entry * position.distance / equity
            elif gate == Gate.NO_ROOM:
                limit = self.data.sizes[t][j][1]
            action = Action.STAY_OUT
            if weight:
                action = Action.BUY if weight > 0 else Action.SELL
            stress = abs(weight) * self.data.sizing["stress_gap"][currency]
            row = tuple(votes[j])
            yield Decision(
                self.data.market.dates[t],
                currency,
                row,
                sum(row),
                action,
                order,
                gate,
                limit,
                weight,
                planned,
                stress,
            )


def _selected_votes(market, votes, factors, first, stop):
    if votes.vote.shape != (len(market.dates), len(CURRENCIES), len(FACTORS)):
        raise ValueError("Expected one vote per fixing, currency and factor")
    selected = set(factors)
    if selected.difference(FACTORS):
        raise ValueError("Unknown factor in replay")
    active = votes.vote[first:stop]
    if len(selected) != len(FACTORS):
        active = np.where([name in selected for name in FACTORS], active, 0)
    if not np.all((active == -1) | (active == 0) | (active == 1)):
        raise ValueError("Each vote must be -1, 0 or 1")
    return active


def _same_month(a, b):
    return a.month == b.month and a.year == b.year


def run(
    market: Market,
    votes: Votes,
    rules: dict,
    start: date,
    end: date,
    *,
    factors=FACTORS,
    account_limits=True,
    keep_decisions=False,
    cost_multiple=1.0,
    prepared: Prepared | None = None,
) -> Result:
    """Start flat. Earlier prices inform volatility but cannot place an order."""
    first = bisect_left(market.dates, start)
    stop = bisect_right(market.dates, end)
    dates = market.dates[first:stop]
    if not dates:
        raise ValueError("No fixings in the requested period")
    if not isfinite(cost_multiple) or cost_multiple < 0:
        raise ValueError("Cost multiple must be finite and non-negative")
    data = prepared if prepared is not None else prepare(market, rules)
    if data.market is not market or data.sizing != rules["sizing"] or data.costs != rules["costs"]:
        raise ValueError("Prepare this market again with the current sizing and cost rules")

    active = _selected_votes(market, votes, factors, first, stop - 1)
    nets = active.sum(axis=2, dtype=np.int16).tolist()

    book = _Book(data, rules, cost_multiple)
    limits = rules["limits"]
    ladder = Ladder(STARTING_EQUITY, STARTING_EQUITY)
    previous = month_start = STARTING_EQUITY
    monthly_pause = False
    decisions = []
    equity, prices, carry, fees, gross, factors_used = np.zeros((6, len(dates)))

    for i, day in enumerate(dates):
        t = first + i
        last = t == stop - 1
        gain, interest, costs = book.settle(t, previous, last)
        current = previous + gain + interest - costs
        if current <= 0 or not isfinite(current):
            raise ValueError(f"Account equity is invalid on {day}: {current}")
        equity[i], prices[i], carry[i], fees[i] = current, gain, interest, costs
        gross[i] = sum(abs(p.units) * data.price[t][j] for j, p in book.held.items()) / current

        gate = Gate.OK
        old_factor = ladder.factor
        if account_limits:
            gate = ladder.step(t, current, limits)
            if i == 0 or not _same_month(day, dates[i - 1]):
                month_start, monthly_pause = previous, False
            if current <= month_start * (1 - limits["monthly_loss"]):
                monthly_pause = True
            if gate == Gate.OK and not last:
                if monthly_pause and _same_month(day, dates[i + 1]):
                    gate = Gate.MONTHLY_LOSS
                elif current <= previous * (1 - limits["daily_loss"]):
                    gate = Gate.DAILY_LOSS
        factors_used[i] = ladder.factor

        if not last:
            book.halve = old_factor == 1 and ladder.factor == 0.5
            book.reduced = ladder.factor < 1
            gates = book.decide(t, nets[i], current, ladder.factor, gate)
            if keep_decisions:
                decisions.extend(book.record(t, active[i].tolist(), current, gates))
        previous = current

    return Result(
        dates,
        equity,
        prices,
        carry,
        fees,
        gross,
        factors_used,
        tuple(book.trades),
        tuple(decisions),
        cost_multiple,
    )
