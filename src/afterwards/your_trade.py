"""What the page needs to let a visitor try the size and exit rules on made-up prices.

The page works the rules out in the browser. `checks` holds trades from the real engine,
and the page's tests must get the same answers.
"""

from datetime import date, timedelta
from itertools import product

import numpy as np

from showwork.data import load_market
from showwork.engine import STARTING_EQUITY, run, volatility
from showwork.types import CURRENCIES, FACTORS, Market, Votes

DAYS = 20  # fixings after the decision
WARMUP = 2
MOODS = {"calm": 10, "usual": 50, "rough": 90}  # percentiles of the normal daily move


def usual_moves(rules: dict) -> dict[str, dict[str, float]]:
    """How far each currency normally moved in a day, on every day we traded."""
    market = load_market(rules, final=True)
    moves = volatility(market.price, rules["sizing"]["vol_half_lives"])
    periods = rules["periods"]
    traded = [periods["development_start"] <= d <= periods["final_end"] for d in market.dates]
    levels = np.percentile(moves[traded], list(MOODS.values()), axis=0)
    return {
        currency: dict(zip(MOODS, levels[:, j].tolist(), strict=True))
        for j, currency in enumerate(CURRENCIES)
    }


def engine_trade(
    rules: dict, currency: str, side: int, move: float, path: list[float], turn: int | None
) -> dict:
    """One trade by the real engine. `path` is each day's price change since the decision."""
    count = WARMUP + 1 + len(path)
    j = CURRENCIES.index(currency)
    price = np.ones((count, len(CURRENCIES)))
    # Equal moves up and down before the decision make `move` the normal daily move.
    price[:WARMUP, j] = [1, np.exp(move)]
    price[WARMUP + 1 :, j] = 1 + np.array(path)
    rate = np.zeros_like(price)
    rate[:, j] = side * rules["costs"]["financing_markup_pct"]  # interest cancels financing
    blank = [np.zeros_like(price) for _ in range(6)]
    dates = tuple(date(2012, 1, 1) + timedelta(days=i) for i in range(count))
    market = Market(dates, price, rate, np.zeros(count), *blank)

    vote = np.zeros((*price.shape, len(FACTORS)), dtype=np.int8)
    until = count if turn is None else WARMUP + turn
    vote[WARMUP:until, j, : rules["decision"]["enter_votes"]] = side
    votes = Votes(vote, vote.astype(float))
    result = run(market, votes, rules, dates[WARMUP], dates[-1], account_limits=False)
    trade = result.trades[0]
    return {
        "currency": currency,
        "side": side,
        "move": move,
        "path": path,
        "turn": turn,
        "size": trade.units / STARTING_EQUITY,
        "closed": (trade.closed - dates[WARMUP]).days,
        "reason": trade.exit_reason,
        "planned_loss": trade.planned_loss,
        "costs": trade.costs,
        "net": trade.net_pnl,
    }


def checks(rules: dict) -> list[dict]:
    """Every currency and side, on paths that end in each kind of exit."""
    rng = np.random.default_rng(rules["evidence"]["seed"])
    cases = []
    for currency, side in product(CURRENCIES, (1, -1)):
        for turn in (None, 1, 7):
            move = float(rng.uniform(0.002, 0.015))
            steps = rng.normal(0, 2 * move, DAYS)
            path = np.round(np.expm1(steps.cumsum()), 6).tolist()
            cases.append(engine_trade(rules, currency, side, round(move, 6), path, turn))
    return cases


def page(rules: dict) -> dict:
    sizing = rules["sizing"]
    moves = usual_moves(rules)
    return {
        "balance": STARTING_EQUITY,
        "days": DAYS,
        "planned_loss": sizing["planned_loss"],
        "stress_loss": sizing["stress_loss"],
        "position_cap": sizing["position_cap"],
        "stop_moves": sizing["stop_sigmas"],
        "currencies": [
            {
                "code": currency,
                "jump": sizing["stress_gap"][currency],
                "cost": rules["costs"]["one_way_bp"][currency] / 10_000,
                "moves": moves[currency],
            }
            for currency in CURRENCIES
        ],
        "checks": checks(rules),
    }
