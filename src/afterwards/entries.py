"""The votes and reason behind each trade, for the download."""

from afterwards.backing import opening_decisions
from showwork.explain import sentence
from showwork.study import Replay
from showwork.types import CURRENCIES


def entries(replay: Replay, rules: dict) -> dict:
    # The trade file is in closing order. Match on the opening date and currency instead.
    dates = replay.result.dates
    filled_on = dict(zip(dates[:-1], dates[1:], strict=True))
    by_trade = {}
    for decision in opening_decisions(replay.result):
        opened = filled_on[decision.day]
        t = replay.market.dates.index(decision.day)
        j = CURRENCIES.index(decision.currency)
        by_trade[f"{opened}-{decision.currency}"] = {
            "decided": decision.day.isoformat(),
            "votes": list(decision.votes),
            "net_votes": decision.net_votes,
            "sentence": sentence(decision, replay.votes.reading[t, j], rules),
        }
    return {"by_trade": by_trade}
