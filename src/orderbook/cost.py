"""What one order would pay in a given book, compared with the middle price."""

from __future__ import annotations

from dataclasses import dataclass

from .book import Book
from .types import Side


@dataclass(frozen=True, slots=True)
class Cost:
    filled: int
    average: float  # ticks
    basis_points: float  # worse than the middle, in hundredths of a percent


def cost_of(book: Book, side: Side, size: int) -> Cost:
    """Walk the other side of the book without changing it."""
    bid, ask = book.best(Side.BUY), book.best(Side.SELL)
    if bid is None or ask is None:
        raise ValueError("The middle price needs a waiting buy and a waiting sell")
    middle = (bid + ask) / 2
    filled = paid = 0
    for price, open_size, _ in book.depth(side.other):
        take = min(size - filled, open_size)
        filled += take
        paid += take * price
        if filled == size:
            break
    average = paid / filled
    worse = average - middle if side is Side.BUY else middle - average
    return Cost(filled, average, worse / middle * 10_000)
