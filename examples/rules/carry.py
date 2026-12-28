"""Follow the interest. It looks again at the first fixing of each month."""

NAME = "High interest"
IDEA = "Each month, buy the three currencies with the highest interest and sell the three lowest."


def signal(view):
    if not view.new_month:
        return view.last  # keep what we decided at the start of the month
    return view.best_against_worst(view.gap[-1], 3)
