# Add a rule in five minutes

Write one small Python file. One command then tests it the way we tested our own system: same engine, same costs, a check for peeking, and a comparison with luck.

> **Running a rule file runs its code, with all your rights on this computer. Only run files that you trust, and read a stranger's file first.**

You need the [set-up from the README](../README.md#set-up). Then:

```bash
uv run lab rule examples/rules/slow_average.py
```

## The whole file

```python
"""The price against its average of the last 200 fixings. A very old rule."""

NAME = "Slow average"
IDEA = "Buy above the average price of the last 200 fixings, and sell below it."


def signal(view):
    return view.side(view.price[-1] - view.average(200))
```

- `NAME` and `IDEA` are text. Write the idea in one plain sentence, before you see a result.
- `signal(view)` is called once for each fixing (one official price a day), in order. It gives nine whole numbers, one for each currency: `1` buy, `-1` sell, `0` stay out.
- `ENTER` is optional. With a line such as `ENTER = 2`, an answer can be a net vote from -5 to 5, and a position opens at 2 votes. It closes when the vote is 0 or against it. Our own system works this way.

An order is filled at the next fixing. The engine chooses the size and keeps the stop and all the loss limits, so a rule only says which way.

## What it prints

It takes about 5 to 10 seconds.

```text
Slow average
Buy above the average price of the last 200 fixings, and sell below it.

Practice years, 2005 to 2016
Answers   3,073 fixings, 9 currencies: buy 53%, sell 47%, out 0%
Peeking   none found. We scrambled all later data at 40 dates

                               This rule  Our system  Always buy
Total return                       +8.3%       -7.3%       -9.7%
Largest fall                      -13.9%      -11.1%      -15.0%
Trades                               874         568          72
Trades that won                      29%         38%         22%
Costs on $1,000,000              $65,111     $46,042      $5,138
Return at twice the costs          -5.1%      -12.6%      -10.0%
Return one fixing later           +15.6%       -5.1%       -9.7%

Against 300 fakes: the same signals on the wrong dates
Average year, this rule           +0.64%
Average year, middle fake         -1.53%
Best 5% of fakes start at         +1.27%
It beat 265 of 300 fakes. Luck alone can do this.
Here the account pauses are off, for the rule and for the fakes.

Tries on this computer: 1.
With no skill at all, one try would make about -1.58% a year.
This rule made +0.64%. Chance that luck does as well at least once: 12%.

The final years stay closed. Add --final when you will change nothing more.
```

This rule made money in practice and beat 265 of 300 fakes. That sounds good, but luck alone does as well in about 12 of 100 tries. At twice the costs it loses. In [our published list](https://showyourwork.pallabdas.me/#textbook) the same rule, "200-day average, checked daily", then lost 19.9% in the final years.

The last lines count your tries. The more rules you try, the better the luckiest one looks. The count is in `.lab/tries.json` on your computer, and git ignores it. The same signals count once, even from another file. A rule that fails a check does not count.

Two options:

```bash
uv run lab rule examples/rules/slow_average.py --json
uv run lab rule examples/rules/slow_average.py --final
```

`--json` prints the same numbers for a program. `--final` also opens 2017 to 2026, and writes that in the count file. Without it, those years are not even loaded. Use it once, when you will change nothing more. We have used these years many times ourselves, so a good result there is not proof.

The command ends with code 0 when the test ran, whatever the result, and 1 when a check failed.

## What `view` holds

Every table is `[fixings so far, 9 currencies]`. `view.price[-1]` is today, and `view.price[-2]` is the fixing before it.

| | |
|---|---|
| `view.price` | US dollars for one unit of the currency |
| `view.gap` | Its interest rate minus the dollar's, percent a year |
| `view.real_price` | The price after inflation. Compare it only with its own past |
| `view.crowd` | Speculators' net position, as a share of all open contracts. Not known for SEK and NOK |
| `view.last` | What your rule answered at the fixing before |
| `view.date`, `view.currencies` | Today, and the order of the nine columns |
| `view.new_week`, `view.new_month` | Is this the first fixing of a week or a month? |
| `view.month_end` | Is this the last fixing of a month? The calendar is known in advance |

| Helper | Gives |
|---|---|
| `view.change(63)` | Price change over 63 fixings. 0.02 is a rise of 2% |
| `view.average(200)` | Average of the last 200 fixings, today included |
| `view.highest(55)`, `view.lowest(55)` | Highest and lowest of the last 55, today included |
| `view.moves(250)` | The last 250 daily changes, as a table |
| `view.side(numbers)` | 1 above zero, -1 below, 0 at zero or when not known |
| `view.best_against_worst(score, 3)` | 1 for the three highest scores, -1 for the three lowest |

`average`, `highest` and `lowest` also take another table: `view.average(1260, view.real_price)`. A number that is not known is NaN, and `view.side` turns it into 0. You can use all of numpy.

To decide once a month, start with `if not view.new_month: return view.last`.

## Why one day at a time

The tables behind `view` are filled one row a day. Later rows are not hidden, they are not there yet. So the usual accidents, such as using tomorrow's row or the average of all years, cannot happen with `view`. It is also fast enough: all 3,073 practice fixings of the example take about 0.06 seconds.

## Four examples

We did not choose them for their results. The first two are also in our published list, and the numbers agree. Practice years, 2005 to 2016:

| File | Total return | Largest fall | Trades | At twice the costs | One fixing later |
|---|---|---|---|---|---|
| `slow_average.py` | +8.3% | -13.9% | 874 | -5.1% | +15.6% |
| `carry.py` | +2.9% | -10.4% | 72 | +2.3% | +4.2% |
| `pause_after_shocks.py` | -20.3% | -20.3% | 565 | -20.3% | -7.3% |
| `cheat.py` | Stopped | | | | |

`pause_after_shocks.py` is our own idea, and it failed. It reached the 20% loss limit in July 2008 and stopped.

`cheat.py` loads the whole market by itself and reads later prices. Without the check, it would win 94% of its trades. This is what you see:

```text
Stopped: The rule peeks. On 2005-01-03 its signal for EUR was -1 (sell). We then changed
only the data after 2005-01-03, and it became +1 (buy). A signal may only use its own
day and earlier days. Take everything from `view`.
```

## The checks

1. **Answers.** Nine whole numbers in the allowed range, at every fixing. If not, the message names the date, the currency and the fix.
2. **Same answer twice.** The rule runs again on the same data and must say the same. Give random numbers a fixed seed.
3. **Peeking.** At 40 dates we scramble all later data and start the rule again. No earlier signal may change. A rule that calls the project's own `load_market` gets the scrambled data too, also through a helper file that it imports.
4. **Costs and delay.** Twice the costs, and every signal one fixing late.
5. **Fakes.** The same signals, moved in time by at least about a year, 300 times. A rule with good timing should beat most of them.

What they cannot catch:

- **What you already know.** `if view.date.year == 2008` passes every check. So does a number that you picked because it worked.
- **Your own files.** A rule may read a file of yours. We cannot scramble it, so you get a note. Numbers typed into a `.py` file get no note. Make sure that each row was public on its day. Reading our `data`, `reports` or `web` folder stops the test.
- **A small or rare peek.** We look at 40 dates, not at all of them.
- **Someone who wants to fool it.** The checks find mistakes. They are not a lock.
- **Tries that it did not see.** It counts only on this computer, and not the 68 rules that we tried on the same years.
- **What the fakes keep.** A fake buys and sells each currency as often as the rule does. So this tests the timing, not the choice to hold a currency all the time. A rule that never changes has no fakes.

"The best of 12 tries" is a rough guide. It treats the tries as separate, and gives them all the spread of this rule's fakes.

## Put a rule in the published list

The list is in [families.py](../src/lab/families.py). It was fixed before any result, so a later rule must say that it came later. Tell us how many rules you tried first. We rehearsed these steps in a copy, with `pause_after_shocks.py`.

1. Write the rule for whole tables, `[all fixings, 9 currencies]`. Row t may use rows up to t only. `side`, `trailing_mean`, `change`, `held`, `looks` and `best_against_worst` are there to help.
2. For a new family, add a name and a sentence to `FAMILIES`. It then votes in the mix "All nine families" too, so change that name or leave the family out in `MIXES`.
3. Add one line at the end of `single_rules`, before `return rules`: `add("pause", "Three-month direction, pause after shocks", after_shocks(price))`
4. Run `uv run lab textbook`. It takes about 12 seconds and writes the page's file. The new row must show the same numbers as `lab rule`. Ours did.
5. Run `uv run pytest tests/test_lab_textbook.py`. The test that scrambles later days covers the new rule. Two tests stop, because they expect 68 rules. Change those numbers, and the same ones in `web/src/components/lab-textbook.test.tsx`, the README and [EXPERIMENTS.md](EXPERIMENTS.md).

## Add a dashboard view

A view is one screen of the dashboard. We rehearsed this one in a copy too: what each year made.

**1. The numbers.** Write `src/lab/years.py` with a function `page(rules)` that gives plain numbers, lists and text:

```python
"""What our system made in each calendar year."""

from lab.signals import both_periods, open_bench
from showwork.metrics import yearly_table


def page(rules: dict) -> dict:
    bench = open_bench(rules)
    results = both_periods(bench, bench.net, enter_votes=rules["decision"]["enter_votes"])
    return {
        period: [
            {"year": row["year"], "made": round(row["return"], 5)}
            for row in yearly_table(result.dates, result)
        ]
        for period, result in results.items()
    }
```

Add `"years"` to `DASHBOARD` in [cli.py](../src/lab/cli.py). Then `uv run lab years` writes `web/public/data/lab/years.json`.

**2. The screen.** Write `web/src/dashboard/views/years.tsx`:

```tsx
import { Await } from "@/components/states"
import { has, once } from "@/lib/data"
import { useData } from "@/lib/use-data"
import type { Period } from "@/lib/types"
import type { ViewProps } from "../views"

type Years = Record<Period, { year: number; made: number }[]>

const read = () => once<Years>("lab/years.json", has("development", "final"))

export default function Years({ period }: ViewProps) {
  const data = useData("years", read)
  return (
    <Await from={data} what="the years" height={400}>
      {(years) => (
        <table className="tabular-nums">
          <caption className="text-left">What each year made</caption>
          <tbody>
            {years[period].map(({ year, made }) => (
              <tr key={year}>
                <th scope="row" className="pr-6 text-left">
                  {year}
                </th>
                <td className="text-right">{(made * 100).toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Await>
  )
}
```

`Await` shows the loading and error states. Keep the visitor's settings in `params` and `setParams`, so that an address can be shared.

**3. The menu.** Add one entry to `VIEWS` in [views.ts](../web/src/dashboard/views.ts):

```ts
  {
    id: "years",
    name: "Years",
    what: "See what each year made",
    usesPeriod: true,
    Screen: lazy(() => import("./views/years")),
  },
```

**4. Check it.** In `web/`, run `npx tsc -b` and `npx vitest run src/dashboard/app.test.tsx`. Then run `npm run dev` and open `/dashboard/#/years`.
