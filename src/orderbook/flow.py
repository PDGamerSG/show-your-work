"""Made-up orders for tests, the demo and the speed test. They are not market data."""

from __future__ import annotations

from collections.abc import Iterator
from random import Random

from .types import Cancel, Command, Kind, New, Replace, Side

START = 110_000  # $1.10000 in ticks of $0.00001
OWNERS = 12


def made_up_orders(count: int, seed: int, spread_out: int = 40) -> Iterator[Command]:
    """About half new orders that wait, a third cancels, the rest trade or change.

    Only `random()` is used, because Python promises the same numbers from it in every version.
    `spread_out` is how many ticks from the middle an order may wait.
    """
    draw = Random(seed).random

    def below(n: int) -> int:
        return int(draw() * n)

    middle = START
    placed: list[tuple[str, int]] = []  # name and first price
    for number in range(count):
        middle += below(3) - 1
        side = Side.BUY if draw() < 0.5 else Side.SELL
        sign = 1 if side is Side.BUY else -1
        what = draw()
        size = (1 + below(20)) * 100
        if placed and what < 0.35:
            # Take one at random, and forget it. Some have traded already, so some are refused.
            spot = below(len(placed))
            placed[spot], placed[-1] = placed[-1], placed[spot]
            yield Cancel(placed.pop()[0])
            continue
        if placed and what < 0.40:
            name, price = placed[below(len(placed))]
            if draw() < 0.5:  # otherwise only the size changes
                price = middle - sign * (1 + below(spread_out))
            yield Replace(name, size, price)
            continue
        name = f"o{number}"
        owner = f"p{below(OWNERS)}"
        if what < 0.44:
            yield New(name, owner, side, size, Kind.MARKET)
        elif what < 0.52:
            kind = Kind.IOC if draw() < 0.5 else Kind.FOK
            yield New(name, owner, side, size, kind, middle + sign * below(6))
        else:
            kind = Kind.POST_ONLY if draw() < 0.2 else Kind.LIMIT
            # Now and then the price reaches across the middle and trades.
            price = middle - sign * (below(spread_out) - 2)
            yield New(name, owner, side, size, kind, price)
            placed.append((name, price))
