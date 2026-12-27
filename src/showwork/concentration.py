"""One bet or many? How much of the book is a single bet on the dollar.

The dollar bet is measured with a basket: equal parts of all nine currencies, against
the dollar. Nothing here places or changes a trade.
"""

from itertools import pairwise
from math import ceil

import numpy as np

from .types import CURRENCIES, Market, Result

BASKET = np.full(len(CURRENCIES), 1 / len(CURRENCIES))


def daily_moves(price: np.ndarray) -> np.ndarray:
    """Row t is the move from fixing t-1 to t. A missing price counts as no move."""
    moves = np.zeros_like(price)
    moves[1:] = price[1:] / price[:-1] - 1
    return np.nan_to_num(moves)


def covariances(moves: np.ndarray, half_life: float) -> np.ndarray:
    """How the currencies have moved together, recent days counting more.

    Row t uses moves up to fixing t and nothing later. It starts from zero, so early rows
    are too small. That is harmless here, because we only ever compare two parts of a row.
    """
    decay = 0.5 ** (1 / half_life)
    table = np.zeros((len(moves), len(CURRENCIES), len(CURRENCIES)))
    for t in range(1, len(moves)):
        table[t] = decay * table[t - 1] + (1 - decay) * np.outer(moves[t], moves[t])
    return table


def dollar_share(book: np.ndarray, covariance: np.ndarray) -> float | None:
    """Forecast share of one book's risk that is the dollar bet: 0 is none, 1 is all of it.

    This is the squared correlation between the book and the basket. `book` holds signed
    shares of the balance. A book with no risk has no answer.
    """
    book_risk = book @ covariance @ book
    basket_risk = BASKET @ covariance @ BASKET
    if book_risk <= 0 or basket_risk <= 0:
        return None
    return float((book @ covariance @ BASKET) ** 2 / (book_risk * basket_risk))


def held_books(market: Market, result: Result) -> tuple[np.ndarray, np.ndarray]:
    """What the account owns after each fixing's orders are filled, rebuilt from the trades.

    Returns signed shares of the balance, and which trade each one belongs to (-1 for none).
    """
    row = {day: i for i, day in enumerate(result.dates)}
    units = np.zeros((len(row), len(CURRENCIES)))
    trade_number = np.full(units.shape, -1)
    for number, trade in enumerate(result.trades):
        j = CURRENCIES.index(trade.currency)
        size = trade.side * trade.units
        for start, end in pairwise((trade.opened, *trade.halvings, trade.closed)):
            units[row[start] : row[end], j] = size
            trade_number[row[start] : row[end], j] = number
            size /= 2
    first = market.dates.index(result.dates[0])
    price = market.price[first : first + len(row)]
    value = np.where(units != 0, units * price, 0)
    return value / result.equity[:, None], trade_number


def profit_parts(books, moves, table) -> tuple[np.ndarray, np.ndarray]:
    """Each position's profit over the next day: all of it, and what is left without the dollar.

    `follows` is how far each currency usually goes when the basket moves 1%. It is known
    before the day starts. All three inputs cover the same fixings.
    """
    basket_risk = (table @ BASKET @ BASKET)[:, None]
    follows = np.divide(
        table @ BASKET, basket_risk, out=np.zeros_like(moves), where=basket_risk > 0
    )
    basket_move = (moves @ BASKET)[:, None]
    whole = books[:-1] * moves[1:]
    rest = books[:-1] * (moves[1:] - follows[:-1] * basket_move[1:])
    return whole, rest


def explained_share(whole: np.ndarray, rest: np.ndarray) -> float | None:
    """Share of the daily swings that goes away when the dollar bet is taken out."""
    swings = (whole.sum(axis=1) ** 2).sum()
    if swings == 0:
        return None
    left = (rest.sum(axis=1) ** 2).sum()
    return max(0.0, float(1 - left / swings))  # below zero means it explained nothing


def likely_range(whole, rest, settings: dict) -> tuple[float, float]:
    """95% range for explained_share. Redraws the period from blocks of days in a row."""
    swings = whole.sum(axis=1) ** 2
    left = rest.sum(axis=1) ** 2
    block = settings["bootstrap_block"]
    # Entry i is the total of the block that starts on day i. The end joins on to the start.
    swings_from = sum(np.roll(swings, -k) for k in range(block))
    left_from = sum(np.roll(left, -k) for k in range(block))
    rng = np.random.default_rng(settings["seed"])
    blocks = ceil(len(swings) / block)
    starts = rng.integers(len(swings), size=(settings["bootstrap_draws"], blocks))
    totals = swings_from[starts].sum(axis=1)
    drawn = totals > 0  # a draw with no positions at all has no answer
    shares = 1 - left_from[starts].sum(axis=1)[drawn] / totals[drawn]
    return tuple(np.percentile(np.maximum(shares, 0), [2.5, 97.5]))


def random_directions(whole, rest, trade_number, settings: dict) -> np.ndarray:
    """The same share if a coin had picked buy or sell for each trade, many times over.

    Sizes and dates stay as they were. One coin covers a trade for its whole life.
    """
    rng = np.random.default_rng(settings["seed"])
    coins = rng.choice([-1, 1], size=(settings["fakes"], trade_number.max() + 1))
    owner = trade_number[:-1]
    # Empty cells pick up some trade's coin too, but a coin times zero is zero.
    return np.array([explained_share(whole * c[owner], rest * c[owner]) for c in coins])


def shares_by_count(books: np.ndarray, table: np.ndarray) -> list[dict]:
    """The middle forecast share on days with one open position, two, three and so on."""
    groups: dict[int, list[float]] = {}
    for book, covariance in zip(books, table, strict=True):
        share = dollar_share(book, covariance)
        if share is not None:
            groups.setdefault(int(np.count_nonzero(book)), []).append(share)
    return [
        {"positions": count, "days": len(groups[count]), "share": float(np.median(groups[count]))}
        for count in sorted(groups)
    ]


def all_jump_loss(books: np.ndarray, stress_gap: dict) -> np.ndarray:
    """Each day's loss, as a share of the balance, if every open position met its own
    stress jump at the same fixing, each in the losing direction."""
    return np.abs(books) @ np.array([stress_gap[c] for c in CURRENCIES])


def dollar_facts(market: Market, result: Result, rules: dict) -> dict:
    """Everything in dollar.json. A share is None when no position was ever held."""
    settings = rules["evidence"]
    first = market.dates.index(result.dates[0])
    period = slice(first, first + len(result.dates))
    moves = daily_moves(market.price)
    # The slower of the two averages that already set position sizes.
    table = covariances(moves, max(rules["sizing"]["vol_half_lives"]))[period]
    books, trade_number = held_books(market, result)
    whole, rest = profit_parts(books, moves[period], table)

    share = explained_share(whole, rest)
    low = high = random_low = random_share = random_high = as_high = None
    if share is not None:
        low, high = likely_range(whole, rest, settings)
        tries = random_directions(whole, rest, trade_number, settings)
        random_low, random_share, random_high = np.percentile(tries, [2.5, 50, 97.5])
        as_high = int(np.count_nonzero(tries >= share))

    losses = all_jump_loss(books, rules["sizing"]["stress_gap"])
    worst = int(np.argmax(losses))
    return {
        "share": share,
        "low": low,
        "high": high,
        "random_share": random_share,
        "random_low": random_low,
        "random_high": random_high,
        "random_tries": settings["fakes"],
        "random_as_high": as_high,
        "by_count": shares_by_count(books, table),
        "days_held": float(np.mean(books.any(axis=1))),
        "all_jump_loss": float(losses[worst]),
        "all_jump_date": result.dates[worst].isoformat() if losses[worst] > 0 else None,
    }
