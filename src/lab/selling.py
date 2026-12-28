"""When should you sell? The same entries as our system, closed in fourteen different ways.

The list of ways was fixed before any result was seen. The engine's stop, sizes, costs and
account limits stay on for all of them.

A way of selling is written as a net vote per fixing and currency, because that is what the engine
reads. While a position should stay open the table holds our own vote, or a vote of 1 if ours has
gone. A vote of 1 keeps a position open and never opens one. A vote of 0 closes it.

After a position is closed, the same side may open again only once our vote has been below the
entry level, at that fixing or later. Without this rule a position sold at its target would be
bought back the next day.

The engine can refuse to open a position, or close it early. The table must know this, or it would
count days and gains for a position that does not exist. The stop depends on prices alone, so the
table works it out. The size and account limits depend on the whole account. So we build the table,
trade it, read what the engine did and build it again, until nothing changes. Each round is right
for at least one fixing more than the round before, so it always ends.
"""

from __future__ import annotations

from dataclasses import dataclass
from itertools import pairwise

import numpy as np

from afterwards.tuning import link
from lab import PERIODS
from lab.signals import Bench, facts, open_bench
from showwork.evidence import DAYS_PER_YEAR, block_bootstrap, fake_rank, holm
from showwork.metrics import trade_summary
from showwork.risk import stop_hit
from showwork.study import period_dates
from showwork.types import CURRENCIES, Result

HOLDS = (1, 5, 10, 21, 42, 63, 126, 252)  # fixings
GAINS = (0.01, 0.02, 0.05)
TRAILS = (0.02, 0.05)


@dataclass(frozen=True)
class Way:
    """`own`, `hold` for so many fixings, take a `gain`, or `trail` the best price so far."""

    kind: str
    size: float = 0

    def sells(self, side: int, vote: int, prices: list[float]) -> bool:
        """Decide at the last of these prices. The first is the price the position opened at."""
        if self.kind == "hold":
            return len(prices) >= self.size  # the sale fills at the next fixing
        if side * vote <= 0:
            return True  # our own exit also ends the gain and trail ways
        now = prices[-1]
        if self.kind == "gain":
            return side * (now / prices[0] - 1) >= self.size
        if self.kind == "trail":
            best = max(prices) if side > 0 else min(prices)
            return side * (now / best - 1) <= -self.size
        return False


OWN = Way("own")
WAYS = (
    OWN,
    *(Way("hold", size) for size in HOLDS),
    *(Way("gain", size) for size in GAINS),
    *(Way("trail", size) for size in TRAILS),
)


@dataclass(frozen=True)
class Record:
    """What the engine did. Row t holds the fills at fixing t."""

    opened: np.ndarray  # [T, N] the side that opened, or 0
    closed: np.ndarray  # [T, N] true where a position closed


def read_record(result: Result) -> Record:
    row = {day: t for t, day in enumerate(result.dates)}
    shape = (len(result.dates), len(CURRENCIES))
    opened, closed = np.zeros(shape, dtype=int), np.zeros(shape, dtype=bool)
    for trade in result.trades:
        j = CURRENCIES.index(trade.currency)
        opened[row[trade.opened], j] = trade.side
        closed[row[trade.closed], j] = True
    return Record(opened, closed)


def one_currency(net, price, way, enter, stops=None, cooloff=0, opened=None, closed=None):
    """Return the table and the openings it asks for, both by the fixing of the decision.

    `stops` is the stop distance for a position ordered at each fixing. Without it there is no
    stop. Without a record of the engine, every opening is taken as filled.
    """
    table, asked = [0] * len(net), [0] * len(net)
    side = start = wait = cool = 0
    for t, vote in enumerate(net):
        if wait * vote < enter:
            wait = 0
        if side:
            if stops and stop_hit(side, price[start], price[t], stops[start - 1]):
                table[t] = side  # the engine closes it, and then keeps out for a while
                side, cool = 0, t + 1 + cooloff
                continue
            if not way.sells(side, vote, price[start : t + 1]):
                table[t] = side * max(1, side * vote)
                if closed and t + 1 < len(net) and closed[t + 1]:
                    side = 0  # an account limit closed it
                continue
            wait = side if side * vote >= enter else 0
            side = 0
        wanted = (vote > 0) - (vote < 0)
        if abs(vote) >= enter and wanted != wait and t >= cool:
            table[t], asked[t] = vote, wanted
            start = t + 1  # an order fills at the next fixing
            if start < len(net) and (opened is None or opened[start] == wanted):
                side = wanted
    return table, asked


def selling_table(net, price, way, enter, stops=None, cooloff=0, record: Record | None = None):
    """Build the table for every currency. Row t uses prices and votes up to row t only."""
    columns = []
    for j in range(net.shape[1]):
        known = [
            None if table is None else table[:, j].tolist()
            for table in (
                stops,
                *((None, None) if record is None else (record.opened, record.closed)),
            )
        ]
        columns.append(
            one_currency(
                net[:, j].tolist(), price[:, j].tolist(), way, enter, known[0], cooloff, *known[1:]
            )
        )
    table, asked = zip(*columns, strict=True)
    return np.array(table).T, np.array(asked).T


@dataclass(frozen=True)
class Sold:
    result: Result
    rounds: int
    asked: int  # openings in the first table, which does not know the size and account limits
    not_filled: int  # how many of those the engine did not open at the next fixing


def sell(bench: Bench, way: Way, period: str) -> Sold:
    """Trade our entries with one way of selling."""
    rows = bench.rows(period)
    enter = bench.rules["decision"]["enter_votes"]
    known = (
        bench.net[rows],
        bench.market.price[rows],
        way,
        enter,
        np.array(bench.prepared.distance)[rows],
        bench.rules["limits"]["cooloff_days"],
    )
    whole = np.zeros_like(bench.net)
    table, first = selling_table(*known)
    asked = not_filled = 0
    for rounds in range(1, len(table) + 2):
        whole[rows] = table
        result = bench.trade(whole, period, enter_votes=enter)
        record = read_record(result)
        if rounds == 1:
            asked = int(np.count_nonzero(first[:-1]))
            not_filled = int(np.count_nonzero(first[:-1] * (record.opened[1:] != first[:-1])))
        again, _ = selling_table(*known, record)
        if np.array_equal(again, table):
            return Sold(result, rounds, asked, not_filled)
        table = again
    raise RuntimeError(f"The table for {way} never agreed with the engine")


def holding_charge(result: Result, yearly_pct: float) -> float:
    """What the engine charged for open positions, in dollars: a yearly rate on their size."""
    days = np.array([(b - a).days for a, b in pairwise(result.dates)])
    open_size = result.gross[:-1] * result.equity[:-1]
    return float((open_size * days).sum()) * yearly_pct / 36_500


def one_way(way: Way, sold: Sold, rules: dict) -> dict:
    result = sold.result
    start = float(result.equity[0] + result.costs[0])
    summary = trade_summary(result)
    held = holding_charge(result, rules["costs"]["financing_markup_pct"])
    earned = float((result.price_pnl + result.carry_pnl).sum())  # the engine took the charge off
    return {
        "kind": way.kind,
        "size": way.size,
        **facts(result),
        "average_win": _dollars(summary["average_win"]),
        "average_loss": _dollars(summary["average_loss"]),
        # Price gains and interest. Less both kinds of costs, this is the total return.
        "before_costs": round((earned + held) / start, 5),
        "holding_share": round(held / start, 5),
        "costs_share": round(float(result.costs.sum()) / start, 5),
        "stopped": sum(trade.exit_reason == "stop" for trade in result.trades),
        "asked": sold.asked,
        "not_filled": sold.not_filled,
        "rounds": sold.rounds,
    }


def _dollars(value: float | None) -> int | None:
    return None if value is None else round(value)


def against_own(own: Result, others: list[Result], rules: dict) -> list[dict]:
    """The yearly average difference from our own exit, with its 95% range and two-sided chance."""
    gaps = np.column_stack([other.returns - own.returns for other in others])
    count = gaps.shape[1]
    low, high, p = block_bootstrap(np.hstack([gaps, -gaps]), rules)
    return [
        {
            "difference": float(gaps[:, i].mean() * DAYS_PER_YEAR),
            "low": float(low[i] * DAYS_PER_YEAR),
            "high": float(high[i] * DAYS_PER_YEAR),
            "p": float(min(1, 2 * min(p[i], p[i + count]))),
        }
        for i in range(count)
    ]


def verdict(difference: float, p_holm: float) -> str:
    if p_holm > 0.05:
        return "unsure"
    return "better" if difference > 0 else "worse"


@dataclass(frozen=True)
class Entries:
    """The rows, currencies and sides of the positions that open."""

    rows: np.ndarray
    currencies: np.ndarray
    sides: np.ndarray


def entries_for(net: np.ndarray, price: np.ndarray, hold: int, enter: int) -> Entries:
    """Every entry our votes ask for with this holding time. No stop, size or account limit."""
    _, asked = selling_table(net, price, Way("hold", hold), enter)
    rows, currencies = np.nonzero(asked[:-1])
    return Entries(rows + 1, currencies, asked[rows, currencies])


def average_gain(entries: Entries, price, long_carry, short_carry, hold: int, shift: int = 0):
    """The average gain of a trade held for `hold` fixings, before trading costs.

    It counts price and interest and gives every trade the same weight. `shift` moves all entries
    together, round the end of the period. A trade still open on the last day ends there.
    """
    start = (entries.rows + shift) % len(price)
    end = np.minimum(start + hold, len(price) - 1)
    j = entries.currencies
    carry = np.where(
        entries.sides > 0,
        long_carry[end, j] - long_carry[start, j],
        short_carry[end, j] - short_carry[start, j],
    )
    moved = entries.sides * (price[end, j] - price[start, j])
    return float(np.mean((moved + carry) / price[start, j]))


def entry_days(bench: Bench, period: str) -> list[dict]:
    """Does our entry day matter? All entries together, moved in time by every possible shift.

    A shift keeps the currencies, the sides and the spacing. Only the days change. The main test
    uses every shift, also the small ones that look much like ours. `p_far` leaves out shifts of
    less than about a year, as the published factor tests do. That is easier to pass here, because
    long trades from neighbouring days are nearly the same trade.
    """
    rows = bench.rows(period)
    net, price = bench.net[rows], bench.market.price[rows]
    first = np.zeros((1, price.shape[1]))
    paid = [
        np.vstack([first, np.cumsum(np.array(daily[rows.start : rows.stop - 1]), axis=0)])
        for daily in (bench.prepared.long_carry, bench.prepared.short_carry)
    ]
    gap = bench.rules["evidence"]["min_shift"]
    found = []
    for hold in HOLDS:
        entries = entries_for(net, price, hold, bench.rules["decision"]["enter_votes"])
        gains = [average_gain(entries, price, *paid, hold, shift) for shift in range(len(price))]
        real, moved = gains[0], np.array(gains[1:])
        beaten, p = fake_rank(real, moved)
        low, middle, high = np.percentile(moved, [2.5, 50, 97.5])
        found.append(
            {
                "hold": hold,
                "trades": len(entries.rows),
                "ours": round(real, 6),
                "random_low": round(float(low), 6),
                "random_middle": round(float(middle), 6),
                "random_high": round(float(high), 6),
                "beaten": beaten,
                "random_tries": len(moved),
                "p": p,
                "p_far": fake_rank(real, np.array(gains[gap : len(gains) - gap + 1]))[1],
            }
        )
    return found


def correct(rows: list[dict], name: str) -> None:
    """Correct one kind of chance for every comparison made, in both periods together."""
    for row, corrected in zip(rows, holm([row.pop(name) for row in rows]), strict=True):
        row[f"{name}_holm"] = round(float(corrected), 4)


def page(rules: dict) -> dict:
    bench = open_bench(rules)
    periods, compared, tested = {}, [], []
    for period in PERIODS:
        start, end = period_dates(rules, period)
        sold = {way: sell(bench, way, period) for way in WAYS}
        ways = [one_way(way, sold[way], rules) for way in WAYS]
        gaps = against_own(sold[OWN].result, [sold[way].result for way in WAYS[1:]], rules)
        days = entry_days(bench, period)
        compared += gaps
        tested += days
        ways[0]["against_own"] = None
        for way, gap in zip(ways[1:], gaps, strict=True):
            way["against_own"] = gap
        periods[period] = {
            "start": start.isoformat(),
            "end": end.isoformat(),
            "ways": ways,
            "win_rate_link": round(
                link(
                    np.array([way["win_rate"] for way in ways]),
                    np.array([way["total_return"] for way in ways]),
                ),
                2,
            ),
            "entry_days": days,
        }
    correct(compared, "p")
    correct(tested, "p")
    correct(tested, "p_far")
    for gap in compared:
        gap["verdict"] = verdict(gap["difference"], gap["p_holm"])
        gap |= {name: round(gap[name], 5) for name in ("difference", "low", "high")}
    return {
        "enter_votes": rules["decision"]["enter_votes"],
        "comparisons": len(compared),
        "entry_day_tests": len(tested),
        "periods": periods,
    }
