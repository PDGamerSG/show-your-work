"""One order book for one symbol: best price first, then first come, first served.

How it is stored, for each side:

- `levels`: price -> queue of waiting orders, oldest first. An OrderedDict is a hash map with a
  linked list through it, so the oldest order, and any order by its id, is found in one step.
- `prices`: the prices in use, sorted with the best one last. The best price is read in one step.
  Most new prices are near the best one, so little has to move to insert them.

`orders` finds any waiting order by its id. The book is changed by one command at a time, and the
same commands always give the same events. Everything in journal.py and exchange.py rests on that.
"""

from __future__ import annotations

from bisect import bisect_left, insort
from collections import OrderedDict

from .types import (
    Accepted,
    Cancel,
    Cancelled,
    Command,
    Event,
    Kind,
    New,
    Reduced,
    Rejected,
    Replace,
    Resting,
    Side,
    Traded,
)

NEVER_WAITS = (Kind.MARKET, Kind.IOC, Kind.FOK)


def _whole(value) -> bool:
    return type(value) is int and value > 0


class _HalfBook:
    """All waiting buys, or all waiting sells."""

    def __init__(self, side: Side):
        # Sorting by sign * price puts the best price last: the highest buy, the lowest sell.
        self.sign = 1 if side is Side.BUY else -1
        self.levels: dict[int, OrderedDict[str, Resting]] = {}
        self.sizes: dict[int, int] = {}  # total open size at each price
        self.prices: list[int] = []  # sign * price, sorted

    @property
    def best(self) -> int | None:
        return self.sign * self.prices[-1] if self.prices else None

    def add(self, order: Resting) -> None:
        queue = self.levels.get(order.price)
        if queue is None:
            queue = self.levels[order.price] = OrderedDict()
            self.sizes[order.price] = 0
            insort(self.prices, self.sign * order.price)
        queue[order.id] = order
        self.sizes[order.price] += order.size

    def remove(self, order: Resting) -> None:
        queue = self.levels[order.price]
        del queue[order.id]
        self.sizes[order.price] -= order.size
        if not queue:
            del self.levels[order.price], self.sizes[order.price]
            del self.prices[bisect_left(self.prices, self.sign * order.price)]

    def reduce(self, order: Resting, by: int) -> None:
        order.size -= by
        self.sizes[order.price] -= by

    def best_first(self):
        return (self.sign * p for p in reversed(self.prices))


class Book:
    def __init__(self) -> None:
        self.sides = {side: _HalfBook(side) for side in Side}
        self.orders: dict[str, Resting] = {}

    def apply(self, command: Command) -> list[Event]:
        """Run one command to its end and say everything that happened, in order."""
        match command:
            case New():
                return self._new(command)
            case Cancel():
                return self._cancel(command)
            case Replace():
                return self._replace(command)
        raise TypeError(f"Not a command: {command!r}")

    # Reading the book

    def best(self, side: Side) -> int | None:
        return self.sides[side].best

    def depth(self, side: Side, levels: int | None = None) -> list[tuple[int, int, int]]:
        """(price, open size, number of orders) at each price, best first."""
        half = self.sides[side]
        rows = [(p, half.sizes[p], len(half.levels[p])) for p in half.best_first()]
        return rows[:levels]

    def queue(self, side: Side, price: int) -> list[Resting]:
        """The orders waiting at one price, first in line first."""
        return list(self.sides[side].levels.get(price, {}).values())

    # Commands

    def _new(self, order: New) -> list[Event]:
        reason = self._refuse(order)
        if reason:
            return [Rejected(order.id, reason)]
        events: list[Event] = []
        left = self._match(order, events)
        if left and order.kind in NEVER_WAITS:
            events.append(Cancelled(order.id, left, "nothing left at its price"))
        elif left:
            self._rest(Resting(order.id, order.owner, order.side, order.price, left), events)
        return events

    def _refuse(self, order: New) -> str | None:
        if not _whole(order.size):
            return "size must be a whole number above zero"
        if order.kind is Kind.MARKET:
            if order.price is not None:
                return "a market order has no price"
        elif not _whole(order.price):
            return "price must be a whole number of ticks above zero"
        if order.id in self.orders:
            return "an order with this id is already waiting"
        if order.kind is Kind.POST_ONLY and self._crosses(order.side, order.price):
            return "it would trade at once"
        if order.kind is Kind.FOK and self._can_fill(order) < order.size:
            return "it cannot be filled completely"
        return None

    def _crosses(self, side: Side, limit: int | None) -> bool:
        best = self.best(side.other)
        if best is None:
            return False
        return limit is None or (best <= limit if side is Side.BUY else best >= limit)

    def _match(self, order: New, events: list[Event]) -> int:
        """Trade with the best price first, and the oldest order first at each price."""
        left = order.size
        other = self.sides[order.side.other]
        while left and self._crosses(order.side, order.price):
            maker = next(iter(other.levels[other.best].values()))
            if maker.owner == order.owner:
                # Nobody may trade with themselves. The older order goes, the new one carries on.
                self._drop(maker)
                events.append(Cancelled(maker.id, maker.size, "it would trade with its own owner"))
                continue
            size = min(left, maker.size)
            events.append(Traded(maker.id, order.id, order.side, maker.price, size))
            left -= size
            if size == maker.size:
                self._drop(maker)
            else:
                other.reduce(maker, size)
        return left

    def _can_fill(self, order: New) -> int:
        """How much would trade now, up to the order's size. The owner's own orders do not count."""
        found = 0
        other = self.sides[order.side.other]
        for price in other.best_first():
            if price > order.price if order.side is Side.BUY else price < order.price:
                break
            for maker in other.levels[price].values():
                if maker.owner != order.owner:
                    found += maker.size
                if found >= order.size:
                    return order.size
        return found

    def _rest(self, order: Resting, events: list[Event]) -> None:
        self.sides[order.side].add(order)
        self.orders[order.id] = order
        events.append(Accepted(order.id, order.side, order.price, order.size))

    def _drop(self, order: Resting) -> None:
        self.sides[order.side].remove(order)
        del self.orders[order.id]

    def _cancel(self, command: Cancel) -> list[Event]:
        order = self.orders.get(command.id)
        if order is None:
            return [Rejected(command.id, "no such order is waiting")]
        self._drop(order)
        return [Cancelled(order.id, order.size, "asked to")]

    def _replace(self, command: Replace) -> list[Event]:
        order = self.orders.get(command.id)
        if order is None:
            return [Rejected(command.id, "no such order is waiting")]
        if not _whole(command.size):
            return [Rejected(command.id, "size must be a whole number above zero")]
        if not _whole(command.price):
            return [Rejected(command.id, "price must be a whole number of ticks above zero")]
        if command.price == order.price and command.size <= order.size:
            self.sides[order.side].reduce(order, order.size - command.size)
            return [Reduced(order.id, order.size)]
        # A new price or a larger size is a new order at the back of the line. It may trade.
        self._drop(order)
        again = New(order.id, order.owner, order.side, command.size, Kind.LIMIT, command.price)
        return [Cancelled(order.id, order.size, "replaced"), *self._new(again)]

    # Checks and copies

    def check(self) -> None:
        """Stop if the book breaks one of its own rules. Used by the tests after every command."""
        buy, sell = self.best(Side.BUY), self.best(Side.SELL)
        if buy is not None and sell is not None and buy >= sell:
            raise AssertionError(f"Crossed book: buy at {buy}, sell at {sell}")
        seen: dict[str, Resting] = {}
        for side, half in self.sides.items():
            if half.prices != sorted(half.sign * p for p in half.levels):
                raise AssertionError(f"Sorted {side} prices do not match the queues")
            if half.sizes.keys() != half.levels.keys():
                raise AssertionError(f"Totals for {side} do not match the queues")
            for price, queue in half.levels.items():
                if not queue or half.sizes[price] != sum(o.size for o in queue.values()):
                    raise AssertionError(f"Wrong total at {side} {price}")
                for key, order in queue.items():
                    if (key, side, price) != (order.id, order.side, order.price) or order.size < 1:
                        raise AssertionError(f"Order {key} is in the wrong place")
                    seen[key] = order
        if seen != self.orders:
            raise AssertionError("Orders found by id do not match the queues")

    def snapshot(self) -> list[dict]:
        """Every waiting order, in an order that rebuilds the same queues."""
        return [
            {"id": o.id, "owner": o.owner, "side": o.side, "price": o.price, "size": o.size}
            for half in self.sides.values()
            for price in half.best_first()
            for o in half.levels[price].values()
        ]

    @classmethod
    def restore(cls, rows: list[dict]) -> Book:
        book = cls()
        for row in rows:
            order = Resting(**{**row, "side": Side(row["side"])})
            book.sides[order.side].add(order)
            book.orders[order.id] = order
        book.check()
        return book
