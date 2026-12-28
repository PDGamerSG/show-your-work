"""Move all the votes later. Prices, stops, costs and the calendar stay put."""

import numpy as np

from showwork.engine import prepare, run
from showwork.study import Replay, total_return
from showwork.types import Votes


def delayed(votes: Votes, days: int) -> Votes:
    """Use earlier votes, including the warm-up. Never wrap the end to the start."""
    if days == 0:
        return votes
    vote = np.zeros_like(votes.vote)
    reading = np.zeros_like(votes.reading)
    vote[days:] = votes.vote[:-days]
    reading[days:] = votes.reading[:-days]
    return Votes(vote, reading)


def late(replay: Replay, rules: dict) -> dict:
    prepared = prepare(replay.market, rules)
    totals = []
    for days in range(41):
        votes = delayed(replay.votes, days)
        result = run(replay.market, votes, rules, replay.start, replay.end, prepared=prepared)
        if days == 0 and not np.array_equal(result.equity, replay.result.equity):
            raise ValueError("The on-time balances changed.")
        totals.append(total_return(result))

    steps = [{"first": d, "last": d, "total": totals[d]} for d in range(11)]
    for first, last in ((11, 20), (21, 40)):
        average = float(np.mean(totals[first : last + 1]))
        steps.append({"first": first, "last": last, "total": average})
    return {"steps": steps}
