"""How fast is it here, and does adding workers help? Made-up orders, this machine only."""

from __future__ import annotations

import os
from concurrent.futures import ProcessPoolExecutor
from random import Random
from time import perf_counter, perf_counter_ns

from .book import Book
from .exchange import share_out
from .flow import made_up_orders
from .types import Cancel, New, Side

SYMBOLS = 64
ORDERS_PER_SYMBOL = 20_000


def _run(work: tuple[list[str], int]) -> tuple[float, float]:
    """Match one worker's symbols. Making the orders is not counted. Returns start and end."""
    symbols, count = work
    lanes = [list(made_up_orders(count, seed=int(name[1:]))) for name in symbols]
    start = perf_counter()
    for commands in lanes:
        apply = Book().apply
        for command in commands:
            apply(command)
    return start, perf_counter()


def _rate(workers: int) -> tuple[float, int]:
    """Commands a second, over the time of the slowest worker, and its number of symbols."""
    names = [f"S{i}" for i in range(SYMBOLS)]
    lanes = share_out(((name, None) for name in names), workers)
    work = [([name for name, _ in lane], ORDERS_PER_SYMBOL) for lane in lanes if lane]
    with ProcessPoolExecutor(max_workers=workers) as pool:
        spans = list(pool.map(_run, work))
    slowest = max(end - start for start, end in spans)
    return SYMBOLS * ORDERS_PER_SYMBOL / slowest, max(len(lane) for lane in lanes)


def _delays(count: int = 200_000) -> tuple[float, float, float]:
    """Middle, 99th and 99.9th percentile time for one command, in microseconds."""
    apply = Book().apply
    times = []
    for command in list(made_up_orders(count, seed=1)):
        before = perf_counter_ns()
        apply(command)
        times.append(perf_counter_ns() - before)
    times.sort()
    return tuple(times[int(count * share)] / 1000 for share in (0.5, 0.99, 0.999))


def _deep(prices: int, tries: int = 2_000) -> float:
    """Microseconds to add and cancel an order at a new, random price among this many others."""
    book = Book()
    for i in range(prices):
        book.apply(New(f"w{i}", "someone", Side.BUY, 1, price=2 * (i + 1)))
    draw = Random(1).random
    pairs = [
        (New("x", "me", Side.BUY, 1, price=2 * int(draw() * prices) + 1), Cancel("x"))
        for _ in range(tries)
    ]
    start = perf_counter()
    for add, cancel in pairs:
        book.apply(add)
        book.apply(cancel)
    return (perf_counter() - start) / tries * 1_000_000


def report() -> str:
    cores = os.cpu_count() or 1
    middle, slow, slowest = _delays()
    lines = [
        f"One book, one command at a time: {middle:.1f} microseconds in the middle case, "
        f"{slow:.1f} at the 99th percentile, {slowest:.1f} at the 99.9th",
        f"{SYMBOLS} symbols, {SYMBOLS * ORDERS_PER_SYMBOL:,} made-up commands, {cores} cores:",
    ]
    workers, first = 1, None
    while workers <= min(cores, 8):
        rate, most = _rate(workers)
        first = first or rate
        lines.append(
            f"  {workers} worker(s)  {rate:>12,.0f} a second  {rate / first:.1f}x"
            f"  the busiest has {most} symbols"
        )
        workers *= 2
    lines.append("Add and cancel at a new price, in a book with many prices already in use:")
    for prices in (100, 10_000, 100_000):
        lines.append(f"  {prices:>7,} prices  {_deep(prices):>6.1f} microseconds")
    lines.append("In memory, without the journal or a network. One busy symbol gains nothing.")
    return "\n".join(lines)
