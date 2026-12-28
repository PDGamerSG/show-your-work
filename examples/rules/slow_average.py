"""The price against its average of the last 200 fixings. A very old rule."""

NAME = "Slow average"
IDEA = "Buy above the average price of the last 200 fixings, and sell below it."


def signal(view):
    return view.side(view.price[-1] - view.average(200))
