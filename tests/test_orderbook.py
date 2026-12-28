"""The order book against hand-worked examples and a slow, simple copy of the rules."""

import json
from itertools import count

import pytest

from orderbook import cases
from orderbook.book import Book
from orderbook.cli import demo
from orderbook.cost import cost_of
from orderbook.exchange import fingerprints, fingerprints_in_parallel, shard_of
from orderbook.flow import made_up_orders
from orderbook.journal import DurableExchange
from orderbook.types import (
    Accepted,
    Cancel,
    Cancelled,
    Kind,
    New,
    Reduced,
    Rejected,
    Replace,
    Side,
    Traded,
    command_from_json,
    to_json,
)

BUY, SELL = Side.BUY, Side.SELL


def book_with(*orders):
    book = Book()
    for name, side, size, price in orders:
        book.apply(New(name, f"owner of {name}", side, size, price=price))
    return book


def names(book, side, price):
    return [order.id for order in book.queue(side, price)]


def test_best_price_first_then_first_come_first_served():
    book = book_with(("far", SELL, 5, 102), ("first", SELL, 5, 101), ("second", SELL, 5, 101))
    assert book.apply(New("me", "me", BUY, 12, price=102)) == [
        Traded("first", "me", BUY, 101, 5),
        Traded("second", "me", BUY, 101, 5),
        Traded("far", "me", BUY, 102, 2),
    ]
    assert book.depth(SELL) == [(102, 3, 1)]


def test_the_waiting_order_sets_the_price():
    book = book_with(("bid", BUY, 5, 105))
    assert book.apply(New("me", "me", SELL, 5, price=100)) == [Traded("bid", "me", SELL, 105, 5)]


def test_the_rest_of_a_limit_order_waits():
    book = book_with(("ask", SELL, 5, 101))
    events = book.apply(New("me", "me", BUY, 8, price=101))
    assert events == [Traded("ask", "me", BUY, 101, 5), Accepted("me", BUY, 101, 3)]
    assert book.best(BUY) == 101 and book.best(SELL) is None


def test_a_market_order_stops_when_the_book_is_empty():
    book = book_with(("ask", SELL, 5, 101))
    events = book.apply(New("me", "me", BUY, 8, Kind.MARKET))
    assert events[1] == Cancelled("me", 3, "nothing left at its price")
    assert not book.orders


def test_ioc_never_waits():
    book = book_with(("ask", SELL, 5, 101), ("far", SELL, 5, 103))
    events = book.apply(New("me", "me", BUY, 8, Kind.IOC, 102))
    assert [type(e) for e in events] == [Traded, Cancelled]
    assert book.best(BUY) is None


def test_fok_is_all_or_nothing():
    book = book_with(("a", SELL, 5, 101), ("b", SELL, 5, 102))
    before = book.snapshot()
    assert type(book.apply(New("me", "me", BUY, 11, Kind.FOK, 102))[0]) is Rejected
    assert book.snapshot() == before
    assert sum(e.size for e in book.apply(New("me", "me", BUY, 10, Kind.FOK, 102))) == 10


def test_fok_does_not_count_the_owners_own_orders():
    book = Book()
    book.apply(New("mine", "me", SELL, 5, price=101))
    book.apply(New("other", "you", SELL, 5, price=101))
    assert type(book.apply(New("big", "me", BUY, 10, Kind.FOK, 101))[0]) is Rejected


def test_post_only_is_refused_if_it_would_trade():
    book = book_with(("ask", SELL, 5, 101))
    assert type(book.apply(New("x", "me", BUY, 5, Kind.POST_ONLY, 101))[0]) is Rejected
    assert type(book.apply(New("y", "me", BUY, 5, Kind.POST_ONLY, 100))[0]) is Accepted


def test_nobody_trades_with_themselves():
    book = Book()
    book.apply(New("old", "me", SELL, 5, price=101))
    book.apply(New("other", "you", SELL, 5, price=101))
    assert book.apply(New("new", "me", BUY, 5, price=101)) == [
        Cancelled("old", 5, "it would trade with its own owner"),
        Traded("other", "new", BUY, 101, 5),
    ]


def test_only_a_smaller_size_keeps_the_place_in_line():
    book = book_with(("a", BUY, 5, 100), ("b", BUY, 5, 100))
    assert book.apply(Replace("a", 3, 100)) == [Reduced("a", 3)]
    assert names(book, BUY, 100) == ["a", "b"]
    book.apply(Replace("a", 6, 100))
    assert names(book, BUY, 100) == ["b", "a"]


def test_a_new_price_can_trade_at_once():
    book = book_with(("bid", BUY, 5, 100), ("ask", SELL, 5, 102))
    events = book.apply(Replace("bid", 5, 102))
    assert events == [Cancelled("bid", 5, "replaced"), Traded("ask", "bid", BUY, 102, 5)]


@pytest.mark.parametrize(
    "command",
    [
        New("x", "me", BUY, 0, price=100),
        New("x", "me", BUY, 1.5, price=100),
        New("x", "me", BUY, True, price=100),
        New("x", "me", BUY, 5, price=-1),
        New("x", "me", BUY, 5),
        New("x", "me", BUY, 5, Kind.MARKET, 100),
        New("a", "me", BUY, 5, price=100),
        Cancel("nobody"),
        Replace("nobody", 1, 100),
        Replace("a", 0, 100),
        Replace("a", 5, 0),
    ],
)
def test_bad_commands_change_nothing(command):
    book = book_with(("a", BUY, 5, 100))
    before = book.snapshot()
    assert [type(e) for e in book.apply(command)] == [Rejected]
    assert book.snapshot() == before


class SlowBook:
    """The rules again, with one list and a full sort each time. Shares no code with Book."""

    def __init__(self):
        self.waiting = []  # [arrival, id, owner, side, price, size]
        self.clock = count()

    def line(self, side):
        rows = [r for r in self.waiting if r[3] == side]
        return sorted(rows, key=lambda r: (r[4] if side == "sell" else -r[4], r[0]))

    def reachable(self, side, price):
        rows = self.line("sell" if side == "buy" else "buy")
        if price is None:
            return rows
        return [r for r in rows if (r[4] <= price if side == "buy" else r[4] >= price)]

    def trades(self, c):
        if isinstance(c, Cancel):
            self.waiting = [r for r in self.waiting if r[1] != c.id]
            return []
        found = [r for r in self.waiting if r[1] == c.id]
        if isinstance(c, Replace):
            if not found:
                return []
            row = found[0]
            if row[4] == c.price and c.size <= row[5]:
                row[5] = c.size
                return []
            self.waiting.remove(row)
            c = New(c.id, row[2], Side(row[3]), c.size, Kind.LIMIT, c.price)
        elif found:
            return []
        rows = self.reachable(c.side, c.price)
        if c.kind == "post_only" and rows:
            return []
        if c.kind == "fok" and sum(r[5] for r in rows if r[2] != c.owner) < c.size:
            return []
        done, left = [], c.size
        for row in rows:
            if not left:
                break
            if row[2] == c.owner:
                self.waiting.remove(row)
                continue
            size = min(left, row[5])
            done.append((row[1], c.id, row[4], size))
            row[5] -= size
            left -= size
            if not row[5]:
                self.waiting.remove(row)
        if left and c.kind in ("limit", "post_only"):
            self.waiting.append([next(self.clock), c.id, c.owner, c.side, c.price, left])
        return done


@pytest.mark.parametrize("seed", range(8))
def test_agrees_with_a_slow_copy_and_keeps_its_own_rules(seed):
    book, slow = Book(), SlowBook()
    kinds = set()
    for command in made_up_orders(2_000, seed, spread_out=10):
        events = book.apply(command)
        book.check()
        kinds.update(type(e) for e in events)
        trades = [(e.maker, e.taker, e.price, e.size) for e in events if isinstance(e, Traded)]
        assert trades == slow.trades(command), command
        for side in Side:
            fast_line = [
                (o.id, p, o.size) for p, _, _ in book.depth(side) for o in book.queue(side, p)
            ]
            assert fast_line == [(r[1], r[4], r[5]) for r in slow.line(side)], command
    assert kinds == {Accepted, Traded, Cancelled, Rejected, Reduced}


def test_no_size_appears_or_disappears():
    book = Book()
    for command in made_up_orders(5_000, 3):
        waiting = sum(o.size for o in book.orders.values())
        events = book.apply(command)
        after = sum(o.size for o in book.orders.values())
        traded = sum(e.size for e in events if isinstance(e, Traded))
        ended = sum(e.size for e in events if isinstance(e, Cancelled))
        refused = isinstance(events[-1], Rejected)
        placed = 0 if refused or isinstance(command, Cancel) else command.size
        if any(isinstance(e, Reduced) for e in events):
            assert after <= waiting
            continue
        # Each trade uses the same size from both sides.
        assert waiting + placed == after + ended + 2 * traded


def orders_for(symbols, each=400):
    lanes = [[(s, c) for c in made_up_orders(each, seed)] for seed, s in enumerate(symbols)]
    return [item for together in zip(*lanes, strict=True) for item in together]


def test_the_number_of_workers_changes_nothing():
    commands = orders_for(["EURUSD", "USDJPY", "GBPUSD", "AUDUSD", "USDCHF"])
    alone = fingerprints(commands)
    assert len(alone) == 5
    assert fingerprints_in_parallel(commands, 3) == alone


def test_a_symbol_always_has_the_same_worker():
    assert [shard_of(s, 8) for s in ("EURUSD", "USDJPY")] == [2, 4]


def test_an_added_worker_only_takes_symbols_for_itself():
    symbols = [f"S{i}" for i in range(500)]
    moved = [s for s in symbols if shard_of(s, 5) != shard_of(s, 4)]
    assert 60 < len(moved) < 140  # about one in five
    assert {shard_of(s, 5) for s in moved} == {4}


def state(engine):
    return {symbol: book.snapshot() for symbol, book in engine.exchange.books.items()}


@pytest.mark.parametrize("snapshot_at", [None, 0, 5, 12])
def test_a_crash_loses_nothing_that_was_saved(tmp_path, snapshot_at):
    commands = orders_for(["EURUSD", "USDJPY"])
    engine, whole = DurableExchange(tmp_path / "a"), DurableExchange(tmp_path / "b")
    batches = [commands[i : i + 50] for i in range(0, len(commands), 50)]
    for number, batch in enumerate(batches[:14]):
        if number == snapshot_at:
            engine.snapshot()
        engine.submit(batch)
        whole.submit(batch)
    engine.close()
    last = sorted((tmp_path / "a").glob("commands-*"))[-1]
    with last.open("ab") as file:
        file.write(b'{"symbol": "EURUSD", "type": "ca')  # the power went out here
    again = DurableExchange(tmp_path / "a")
    assert again.sequence == whole.sequence == 700
    assert state(again) == state(whole)
    for batch in batches[14:]:
        assert again.submit(batch) == whole.submit(batch)
    assert state(again) == state(whole)


def test_a_snapshot_makes_the_older_journal_unnecessary(tmp_path):
    engine = DurableExchange(tmp_path)
    commands = orders_for(["EURUSD"])
    engine.submit(commands[:50])
    engine.snapshot()
    engine.submit(commands[50:60])
    engine.close()
    first, second = sorted(tmp_path.glob("commands-*"))
    first.unlink()
    assert state(DurableExchange(tmp_path)) == state(engine)
    second.rename(tmp_path / "commands-000000000055.jsonl")
    with pytest.raises(ValueError, match="missing"):
        DurableExchange(tmp_path)


def test_a_failed_save_runs_nothing_and_stops_the_worker(tmp_path, monkeypatch):
    engine = DurableExchange(tmp_path)

    def full_disk(_):
        raise OSError("disk full")

    monkeypatch.setattr("orderbook.journal.os.fsync", full_disk)
    batch = orders_for(["EURUSD"])[:5]
    with pytest.raises(OSError, match="disk full"):
        engine.submit(batch)
    monkeypatch.undo()
    assert not engine.exchange.books
    with pytest.raises(ValueError, match="closed"):
        engine.submit(batch)


def test_commands_survive_json():
    for command in made_up_orders(300, 5):
        assert command_from_json(json.loads(json.dumps(to_json(command)))) == command


def test_a_larger_order_pays_more():
    book = book_with(("b", BUY, 100, 99), ("a", SELL, 100, 101), ("c", SELL, 100, 103))
    small, large = cost_of(book, BUY, 100), cost_of(book, BUY, 200)
    assert small.average == 101 and small.basis_points == pytest.approx(100)
    assert large.average == 102 and large.basis_points == pytest.approx(200)
    assert cost_of(book, BUY, 500).filled == 200


def test_the_browsers_cases_are_up_to_date():
    assert cases.FILE.read_text(encoding="utf-8") == cases.text(), "run: uv run orderbook cases"


def test_the_demo_tells_the_story():
    told = demo()
    assert "y1 trades 200 with b1 at 1.10010" in told
    assert "y2 is refused: it cannot be filled completely" in told
