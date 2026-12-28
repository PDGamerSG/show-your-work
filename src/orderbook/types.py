"""The words the order book uses. Prices and sizes are whole numbers, so nothing is ever rounded.

A price is a number of ticks. For EUR/USD one tick is $0.00001, so 110000 means $1.10000.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
from enum import StrEnum


class Side(StrEnum):
    BUY = "buy"
    SELL = "sell"

    @property
    def other(self) -> Side:
        return Side.SELL if self is Side.BUY else Side.BUY


class Kind(StrEnum):
    """What happens to the part that does not trade at once."""

    LIMIT = "limit"  # it waits in the book
    MARKET = "market"  # any price will do; what is left is cancelled
    IOC = "ioc"  # "immediate or cancel": never waits
    FOK = "fok"  # "fill or kill": all of it now, or none of it
    POST_ONLY = "post_only"  # it must wait; refused if it would trade at once


@dataclass(frozen=True, slots=True)
class New:
    """Place an order. A market order has no price."""

    id: str
    owner: str
    side: Side
    size: int
    kind: Kind = Kind.LIMIT
    price: int | None = None


@dataclass(frozen=True, slots=True)
class Cancel:
    id: str


@dataclass(frozen=True, slots=True)
class Replace:
    """Change a waiting order. `size` is the new size still open.

    Only a smaller size at the same price keeps the place in the queue.
    """

    id: str
    size: int
    price: int


Command = New | Cancel | Replace


@dataclass(slots=True)
class Resting:
    """An order waiting in the book."""

    id: str
    owner: str
    side: Side
    price: int
    size: int  # what is still open


@dataclass(frozen=True, slots=True)
class Accepted:
    """The order is now waiting in the book with this size."""

    id: str
    side: Side
    price: int
    size: int


@dataclass(frozen=True, slots=True)
class Traded:
    """Two orders met. The price is the waiting order's price."""

    maker: str  # the order that was waiting
    taker: str  # the order that arrived
    taker_side: Side
    price: int
    size: int


@dataclass(frozen=True, slots=True)
class Reduced:
    """A waiting order became smaller and kept its place."""

    id: str
    size: int


@dataclass(frozen=True, slots=True)
class Cancelled:
    id: str
    size: int  # what was still open
    reason: str


@dataclass(frozen=True, slots=True)
class Rejected:
    id: str
    reason: str


Event = Accepted | Traded | Reduced | Cancelled | Rejected

_COMMANDS = {"new": New, "cancel": Cancel, "replace": Replace}
_EVENTS = {
    "accepted": Accepted,
    "traded": Traded,
    "reduced": Reduced,
    "cancelled": Cancelled,
    "rejected": Rejected,
}
_NAMES = {kind: name for name, kind in (_COMMANDS | _EVENTS).items()}


def to_json(record: Command | Event) -> dict:
    return {"type": _NAMES[type(record)], **asdict(record)}


def command_from_json(row: dict) -> Command:
    fields = dict(row)
    kind = _COMMANDS[fields.pop("type")]
    if kind is New:
        fields["side"] = Side(fields["side"])
        fields["kind"] = Kind(fields["kind"])
    return kind(**fields)
