"""The command `orderbook`: watch orders meet, measure the speed, write the page's test cases."""

from __future__ import annotations

import argparse

from . import cases, speed
from .book import Book
from .types import Accepted, Cancel, Cancelled, Command, Event, Kind, New, Reduced, Side, Traded

TICK = 100_000

STEPS: list[tuple[str, Command]] = [
    ("Ana waits to sell 300 at 1.10020", New("a1", "Ana", Side.SELL, 300, price=110_020)),
    ("Ben waits to sell 200 at a better price", New("b1", "Ben", Side.SELL, 200, price=110_010)),
    ("Cara joins Ben's price, behind him", New("c1", "Cara", Side.SELL, 400, price=110_010)),
    ("Dev waits to buy 500 at 1.09990", New("d1", "Dev", Side.BUY, 500, price=109_990)),
    (
        "You buy 700 at any price: Ben, then Cara, then Ana",
        New("y1", "You", Side.BUY, 700, Kind.MARKET),
    ),
    ("Dev changes their mind", Cancel("d1")),
    (
        "You want all 900 or nothing. Only 200 are for sale",
        New("y2", "You", Side.BUY, 900, Kind.FOK, 110_020),
    ),
]


def price(ticks: int) -> str:
    return f"{ticks / TICK:.5f}"


def say(event: Event) -> str:
    match event:
        case Traded():
            return f"{event.taker} trades {event.size} with {event.maker} at {price(event.price)}"
        case Accepted():
            return f"{event.id} waits: {event.side} {event.size} at {price(event.price)}"
        case Reduced():
            return f"{event.id} is now {event.size} and keeps its place"
        case Cancelled():
            return f"{event.id} is cancelled with {event.size} open: {event.reason}"
    return f"{event.id} is refused: {event.reason}"


def picture(book: Book) -> str:
    rows = [("sell", *row) for row in reversed(book.depth(Side.SELL))]
    rows += [("buy", *row) for row in book.depth(Side.BUY)]
    if not rows:
        return "    (empty)"
    return "\n".join(
        f"    {side:<4} {price(ticks)}  {size:>5}  "
        + ", ".join(o.id for o in book.queue(Side(side), ticks))
        for side, ticks, size, _ in rows
    )


def demo() -> str:
    book = Book()
    lines = []
    for number, (title, command) in enumerate(STEPS, 1):
        lines.append(f"{number}. {title}")
        lines += [f"    {say(event)}" for event in book.apply(command)]
        lines += [picture(book), ""]
    return "\n".join(lines).rstrip()


def main() -> None:
    parser = argparse.ArgumentParser(prog="orderbook", description=__doc__)
    parser.add_argument("what", choices=("demo", "speed", "cases"))
    what = parser.parse_args().what
    if what == "demo":
        print(demo())
    elif what == "speed":
        print(speed.report())
    else:
        cases.FILE.write_text(cases.text(), encoding="utf-8")
        print(f"Wrote {cases.FILE.name}")
