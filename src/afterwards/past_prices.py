"""Every daily price the test used, for the watch-only half of the practice exchange.

These are the European Central Bank's own rates, turned into dollars for one unit. There is one
price a day, so there is no order book, no high and no low, and nothing is made up in between.
"""

from __future__ import annotations

from bisect import bisect_left, bisect_right

from showwork.data import load_market
from showwork.types import CURRENCIES

DIGITS = 6  # figures that count, about as many as the central bank publishes


def past_prices(rules: dict) -> dict:
    market = load_market(rules, final=True)
    periods = rules["periods"]
    first = bisect_left(market.dates, periods["development_start"])
    stop = bisect_right(market.dates, periods["final_end"])
    dates = market.dates[first:stop]
    return {
        "dates": [day.isoformat() for day in dates],
        # The last day of each period has no order for a next day, so the page has no decision.
        "no_decision": [
            max(d for d in dates if d <= periods[f"{name}_end"]).isoformat()
            for name in ("development", "final")
        ],
        "prices": {
            currency: [float(f"{p:.{DIGITS}g}") for p in market.price[first:stop, j].tolist()]
            for j, currency in enumerate(CURRENCIES)
        },
    }
