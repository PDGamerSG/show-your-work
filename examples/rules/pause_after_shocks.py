"""Our own idea. A shock can end a trend, so wait until it is two weeks old.

We chose the four numbers before we saw a result, and did not change them.
"""

import numpy as np

NAME = "Pause after shocks"
IDEA = "Follow the last three months, but stay out for ten fixings after a very large move."

MONTHS_3 = 63  # fixings
YEAR = 252
PAUSE = 10
LARGE = 3  # times the usual daily move


def signal(view):
    moves = view.moves(YEAR)
    shocked = np.abs(moves[-PAUSE:]) > LARGE * moves.std(axis=0)
    direction = view.side(view.change(MONTHS_3))
    return np.where(shocked.any(axis=0), 0, direction)
