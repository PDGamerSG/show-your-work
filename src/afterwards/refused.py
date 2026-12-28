"""Every order a risk rule refused, with the same wish on following days told once."""

from collections import Counter

from showwork.export import AHEAD, days
from showwork.study import Replay
from showwork.types import Gate

REFUSALS = (Gate.NO_ROOM, Gate.COOLING_OFF)


def group(years: dict) -> dict:
    """One run is one currency, side and reason, refused at every fixing from first to last."""
    fixings = {date: day for year in years.values() for date, day in year.items()}
    gates = Counter()
    runs = []
    before = {}  # the run each currency was in at the previous fixing
    for date in sorted(fixings):
        today = {}
        for row in fixings[date]["currencies"]:
            gates[row["gate"]] += 1
            if row["gate"] not in REFUSALS:
                continue
            currency, votes = row["currency"], row["net_votes"]
            wish = {
                "currency": currency,
                "side": "BUY" if votes > 0 else "SELL",
                "reason": row["gate"],
            }
            run = before.get(currency)
            if run and all(run[key] == wish[key] for key in wish):
                run["last"] = date
                run["days"] += 1
            else:
                run = {
                    **wish,
                    "first": date,
                    "last": date,
                    "days": 1,
                    "net_votes": votes,
                    "next_20": row["next_20"],
                }
                runs.append(run)
            today[currency] = run
        before = today
    return {
        "ahead": AHEAD,
        "no_room": gates[Gate.NO_ROOM],
        "cooling_off": gates[Gate.COOLING_OFF],
        "cut_to_fit": gates[Gate.CUT_TO_FIT],
        "runs": runs,
    }


def refused(replay: Replay, rules: dict) -> dict:
    return group(days(replay, rules))
