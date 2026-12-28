"""Commands and the events they must cause, for the browser's copy of the book.

The page runs its own book, written in TypeScript. Its tests replay this file and must get the
same events, one by one, and end with the same orders waiting.
"""

from __future__ import annotations

import json
from pathlib import Path

from .book import Book
from .flow import made_up_orders
from .types import to_json

FILE = Path(__file__).resolve().parents[2] / "web/src/lib/order-book.cases.json"


def build(count: int = 1500, seed: int = 20261228) -> dict:
    book = Book()
    steps = []
    # Orders close together, so that queues, partial fills and self-trades happen often.
    for command in made_up_orders(count, seed, spread_out=12):
        events = book.apply(command)
        steps.append([to_json(command), [to_json(e) for e in events]])
    return {"seed": seed, "steps": steps, "waiting": book.snapshot()}


def text() -> str:
    cases = build()
    steps = ",\n".join(json.dumps(step, separators=(",", ":")) for step in cases["steps"])
    waiting = json.dumps(cases["waiting"], separators=(",", ":"))
    return f'{{"seed":{cases["seed"]},"steps":[\n{steps}\n],\n"waiting":{waiting}}}\n'
