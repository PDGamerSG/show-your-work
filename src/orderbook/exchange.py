"""Many symbols. Each symbol has its own book, and no book ever needs to look at another.

That is what makes it scale: symbols can be shared out between processes, or machines, without a
lock. One symbol stays with one worker, because its orders must be matched one after another.
"""

from __future__ import annotations

import json
from collections.abc import Iterable
from concurrent.futures import ProcessPoolExecutor
from functools import cache
from hashlib import sha256

from .book import Book
from .types import Command, Event, to_json

Routed = tuple[str, Command]


@cache
def shard_of(symbol: str, shards: int) -> int:
    """The worker for this symbol, the same in every run and on every machine.

    Each worker draws a number for the symbol and the highest wins ("rendezvous hashing"). An added
    worker can only win symbols for itself, so no symbol moves between the workers already there.
    """
    return max(range(shards), key=lambda n: sha256(f"{symbol}/{n}".encode()).digest())


class Exchange:
    def __init__(self, books: dict[str, Book] | None = None):
        self.books = books or {}

    def apply(self, symbol: str, command: Command) -> list[Event]:
        book = self.books.get(symbol)
        if book is None:
            book = self.books[symbol] = Book()
        return book.apply(command)


def fingerprints(commands: Iterable[Routed]) -> dict[str, str]:
    """Run the commands and return one hash of all events for each symbol."""
    exchange = Exchange()
    hashes = {}
    for symbol, command in commands:
        events = exchange.apply(symbol, command)
        digest = hashes.setdefault(symbol, sha256())
        digest.update(json.dumps([to_json(e) for e in events]).encode())
    return {symbol: digest.hexdigest() for symbol, digest in hashes.items()}


def share_out(commands: Iterable[Routed], shards: int) -> list[list[Routed]]:
    lanes: list[list[Routed]] = [[] for _ in range(shards)]
    for symbol, command in commands:
        lanes[shard_of(symbol, shards)].append((symbol, command))
    return lanes


def fingerprints_in_parallel(commands: Iterable[Routed], workers: int) -> dict[str, str]:
    """The same answer as `fingerprints`, from several processes."""
    lanes = [lane for lane in share_out(commands, workers) if lane]
    found: dict[str, str] = {}
    with ProcessPoolExecutor(max_workers=workers) as pool:
        for part in pool.map(fingerprints, lanes):
            found.update(part)
    return found
