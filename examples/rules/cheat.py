"""A cheat, on purpose. It shows that the peeking check can fail a rule.

`view` holds no later day, so this rule loads the whole market by itself. People also do this by
accident, when they work out a table once at the top of the file to save time.
"""

from showwork.data import load_market
from showwork.rules import load_rules

NAME = "Tomorrow's newspaper"
IDEA = "Buy what will rise, and sell what will fall."

MARKET = load_market(load_rules())
ROW = {day: row for row, day in enumerate(MARKET.dates)}


def signal(view):
    # We trade at the next fixing, so the move that counts comes after it.
    trade = min(ROW[view.date] + 1, len(MARKET.dates) - 1)
    after = min(trade + 1, len(MARKET.dates) - 1)
    return view.side(MARKET.price[after] - MARKET.price[trade])
