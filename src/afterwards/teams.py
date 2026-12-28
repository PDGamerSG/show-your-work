"""Every mix of the five factors, traded with the published rules and account limits on."""

from __future__ import annotations

from itertools import combinations

from showwork.engine import prepare, run
from showwork.metrics import largest_drawdown
from showwork.study import Replay, replay_period, total_return
from showwork.types import FACTORS, Result

PERIODS = ("development", "final")

# All 32, from nobody to all five. Each team lists its factors in the usual order.
TEAMS = [team for size in range(len(FACTORS) + 1) for team in combinations(FACTORS, size)]


def play(replay: Replay, rules: dict) -> dict[tuple[str, ...], Result]:
    """Trade one period once for each team. A factor that is not on the team casts no vote."""
    prepared = prepare(replay.market, rules)
    return {
        team: run(
            replay.market,
            replay.votes,
            rules,
            replay.start,
            replay.end,
            factors=team,
            prepared=prepared,
        )
        for team in TEAMS
    }


def facts(result: Result) -> dict:
    fall, _, _ = largest_drawdown(result.dates, result.equity)
    return {
        "total_return": round(total_return(result), 6),
        "trades": len(result.trades),
        "largest_fall": round(fall, 6),
    }


def page(rules: dict) -> dict:
    """What teams.json holds."""
    played = {period: play(replay_period(rules, period), rules) for period in PERIODS}
    return {
        "votes_needed": rules["decision"]["enter_votes"],
        "teams": [
            {
                "factors": list(team),
                **{period: facts(results[team]) for period, results in played.items()},
            }
            for team in TEAMS
        ],
    }
