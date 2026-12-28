# TradeMaster

**Pallab Das**

Live link: [trademaster.pallabdas.me](https://trademaster.pallabdas.me/)

Demo video, 2:25, also [on YouTube](https://youtu.be/0PdsGRZP7GA) in full quality:

https://github.com/user-attachments/assets/a6e8dee7-018f-4314-b8a4-1a1e7448ff46

<p align="center">
  <img src="docs/images/first-screen.png" width="760"
       alt="The TradeMaster homepage: 'It made 12.4%. Luck could explain it.' over five real factor curves in green and 25 fakes in blue">
</p>

A five-factor currency trading system that must beat its own fakes. Once a day, five factors vote on nine currencies against the US dollar. The system decides to BUY, SELL or STAY OUT and writes down why. Then each factor is replayed 999 times with its timing moved, to see whether the real one was better than luck.

This repository holds the trading engine, the official data files it reads, the locked final test with its receipt, the reports, and the website with its dashboard. It was built for Dumroo Hackathon 2026, Problem 1. The system and its test use past data only. No real money, not advice.

Start here: [one-page proposal](https://trademaster.pallabdas.me/proposal.pdf) · [the final report](reports/final.md) · [one-page summary](submission/one-page.pdf) · [the brief, line by line](docs/BRIEF.md) · [design](docs/DESIGN.md) · [AI log](docs/AI_LOG.md)

## The result

We froze this system before its single 2017–2026 test. A discarded dollar-yen experiment had already used 2017. The check below shows what changes when we leave that year out.

| | Practice, 2005 to 2016 | Final test, 2017 to 2026 |
|---|---|---|
| Total return, after costs, above cash | -7.3% | **+12.4%** |
| Largest fall | -11.1% | -5.7% |
| Win rate | 38% of 568 trades | 48% of 382 trades |
| Holding all nine currencies, no skill | -18.2% | -19.7% |

In the words we fixed beforehand: **"We can't tell whether it makes money. The target is ruled out."** Ten good years are not enough to rule out luck. Four trades were still open when the test ended. Closing them at the last price made $53,698, which is 43% of the profit. [Receipt](final_receipt.json) · [What we said before looking](docs/PREREGISTRATION.md)

### Two checks after the result

**What if we leave 2017 out?** The [preregistration](docs/PREREGISTRATION.md) says we wrote it before computing any results. That applies only to this system. An earlier Tokyo dollar-yen experiment covered 2008–2017 and lost 1.4%. We dropped it before writing the rules. Removing 2017 from the saved daily returns lowers the yearly average from **+1.19% to +0.92%**. The 95% range still includes zero (−0.73% to +2.54%). This keeps the original positions and cannot recreate an unseen test. [Check every year](https://trademaster.pallabdas.me/dashboard/#leaving-out) · [Earlier experiment](docs/research/market-choice.md)

**Why did net dollar exposure pass 75%?** The limit applies when opening positions. An exit can remove an offset. The [frozen report](reports/final.md) attributed the peak to prices alone. We found **77 trading days above 75% in 19 stretches**. In 17, the plan was within the cap before the next daily price. In the other two, closing the Australian dollar position alone put the plan over the line.

| First day above 75% | Before | Planned at previous prices | After the exit | Trading days above | Decision |
|---|---:|---:|---:|---:|---|
| 7 Feb 2019 | 72.0% | 90.0% | 89.4% | 10 | [6 Feb](https://trademaster.pallabdas.me/dashboard/#day=2019-02-06-AUD&period=final) |
| 21 Sep 2026 | 73.6% | 93.6% | 94.1% | 9 | [18 Sep](https://trademaster.pallabdas.me/dashboard/#day=2026-09-18-AUD&period=final) |

[Inspect the limits](https://trademaster.pallabdas.me/dashboard/#risk) · [All 19 stretches](web/public/data/final/limits.json) · [Reproduce both checks](docs/BRIEF.md#reproduce-the-two-checks)

## One decision that lost money

On 19 February 2020 the system decided to sell the Japanese yen. The trade opened the next day and hit its stop a week later. It lost $8,012, or 0.75% of the balance: the worst trade of the final test. The plan was 0.40%. We trade once a day, so a price can pass the stop before we can act.

```bash
uv run showwork explain 2020-02-19 JPY
```

[See the whole day](https://trademaster.pallabdas.me/#day), with the votes for all nine currencies.

## Features

[The dashboard](https://trademaster.pallabdas.me/dashboard/) holds everything in one place. Its tools use past data only. The practice exchange sits beside them and is not part of the test.

| Feature | What it does |
| --- | --- |
| Overview | Walks through the years, one day at a time: balance, positions, votes and limits |
| Trades | Searches all 950 trades. Each one has its bill, its votes and its reason |
| Build | Tests rules you make yourself. Practice years first, every try counted against luck, and the final years closed until you lock one system |
| Shock | Moves the prices on any day and shows the loss |
| Mix | Combines several systems and shows if it helps |
| [Practice exchange](https://trademaster.pallabdas.me/dashboard/#/exchange) | Lets you trade at simulated prices with fake money, look up past prices, or watch live ones |
| The test | Shows the evidence in chapters: factors, decisions, results, risk, checks and the Lab |
| One-minute tour | Visits the main points in seven stops |

## How it works

Official data files go in, five factors vote on each currency, and the engine turns the votes into orders with a size, a stop and a reason.

```mermaid
flowchart TB
  data[("Official daily data<br/>data/raw")]
  subgraph factors["Five factors vote · showwork/factors.py"]
    direction LR
    trend["Trend<br/>Has it been rising?"]
    carry["Carry<br/>Does it pay more interest?"]
    value["Value<br/>Is it cheap?"]
    storm["Storm<br/>Is the market panicking?"]
    crowd["Crowd<br/>Is a crowded bet breaking up?"]
  end
  decide["Add the votes<br/>+2 or more: BUY, -2 or less: SELL<br/>anything else: STAY OUT"]
  risk["Risk check: cut, refuse or pass<br/>showwork/risk.py"]
  fill["Fill at the next daily price, with costs<br/>showwork/engine.py"]
  fakes["Replay each factor 999 times<br/>showwork/evidence.py"]
  files[("Saved decisions, trades and results<br/>web/public/data")]
  site["Website and dashboard<br/>web/src"]

  data --> factors
  factors --> decide
  decide -- "BUY or SELL" --> risk
  risk --> fill
  factors --> fakes
  fill --> files
  fakes --> files
  files --> site
```

A position closes when its net vote no longer leans its way, or at a stop five normal daily moves away. A trade plans to lose at most 0.5% of the balance at the stop. After a 6% fall the account trades at half size. After 12% it closes everything and waits. After 20% it stops for good.

Every decision is saved with its votes, its reason, its size and what would have changed it.

Storm is not a fifth opinion about prices. It only switches Carry off in a panic, so the system is four opinions and a switch.

### The whole decision in 578 lines of Python

Most of this repository is tests, checks and the website. The system that trades is one settings file and three Python files:

| Read in this order | Lines | What it decides |
| --- | --- | --- |
| [`rules.toml`](rules.toml) | 94 | Every number: factors, sizes, limits, costs and the target |
| [`factors.py`](src/showwork/factors.py) | 90 | How each factor votes |
| [`risk.py`](src/showwork/risk.py) | 90 | The size of a trade, the stop and the loss limits |
| [`engine.py`](src/showwork/engine.py) | 398 | One day at a time: fill, count the profit, vote, check the risk, write the orders |

To change something, start with [Making a small change](docs/CHANGING_IT.md). It lists changes with the result to expect.

The website is static. It reads the saved files, so it needs no server of its own. [The design notes](docs/DESIGN.md) explain each step, what we left out, and the code map.

## Screenshots

The dashboard in its dark theme, at a width of 1600 pixels.

<p align="center">
  <img src="docs/images/dashboard.png" width="860"
       alt="The dashboard overview on 29 October 2026: the balance against three simple choices, the falls below it, and the limits in use on the right">
  <br><em>Overview: the account on one day, against three simple choices, with every limit in use.</em>
</p>

<table>
  <tr>
    <td width="50%"><img src="docs/images/one-day.png"
         alt="One day, 19 February 2020: a table of currencies with five votes each, the answer, the order and the size"></td>
    <td width="50%"><img src="docs/images/tuning.png"
         alt="A chart of 729 mixes of settings: the best one in practice made 15.6%, then lost 14.5% in the final test"></td>
  </tr>
  <tr>
    <td><em>One day: five votes for each currency, the answer and the size.</em></td>
    <td><em>Tuning: the best settings in practice came almost last in the final test.</em></td>
  </tr>
</table>

## Proposal

What we made, how it scales, how a company could use it, how to put it in place, what we need and what we build next. No company uses it yet, and the months in the plan are our estimates.

| File | What it is |
| --- | --- |
| [One-page proposal](https://trademaster.pallabdas.me/proposal.pdf) (PDF) | Everything on one A4 page |
| [Full proposal](https://trademaster.pallabdas.me/proposal-full.pdf) (PDF) | 30 slides, with every diagram |
| [Full proposal](pitch/TradeMaster-Proposal.pptx) (PowerPoint) | The same slides, to edit. GitHub downloads this one |
| [Diagrams](pitch/diagrams) | The flow on the one page, then architecture, user interaction, deployment, scaling, monitoring and a day in a company. Each is a picture and an Excalidraw file |

<table>
  <tr>
    <td width="42%" rowspan="2"><a href="https://trademaster.pallabdas.me/proposal.pdf"><img src="docs/images/proposal-one-page.png"
         alt="The one-page proposal: a hand-drawn flow, the five factors, what happened, company use, a five-step plan, scaling, needs, next steps, weak points and the AI log"></a></td>
    <td width="58%"><a href="https://trademaster.pallabdas.me/proposal-full.pdf"><img src="docs/images/proposal-scaling.png"
         alt="Slide 20, the scaling diagram: a static site for visitors today, and a planned API, job queue, worker pool, record store and autoscaler"></a></td>
  </tr>
  <tr>
    <td><a href="https://trademaster.pallabdas.me/proposal-full.pdf"><img src="docs/images/proposal-teams.png"
         alt="Slide 23, a table of four teams that could use it: teachers and students, education AI product teams, finance research and risk, and compliance"></a></td>
  </tr>
  <tr>
    <td><em>The one-page proposal.</em></td>
    <td><em>From the full proposal: how it scales, and who could use it. In the diagrams, solid boxes run today and dashed boxes are planned.</em></td>
  </tr>
</table>

## Doubt it? Try these

Everything here is on the live page. The ones marked * were added after the final result. They changed no rule, trade or verdict.

| Your question | Where to look |
|---|---|
| Is a factor better than luck? | [The lineup](https://trademaster.pallabdas.me/#lineup): spot the real factor among its fakes |
| Why did it do that? | [One day](https://trademaster.pallabdas.me/#day): any day, any currency. Change a vote* and see the answer change |
| Why didn't you tune it until it made money? | [How to make the past look good](https://trademaster.pallabdas.me/#tuning)*: the best of 729 settings made 15.6% in practice, then lost 14.5% |
| Did it see the future? | [Try to catch it peeking](https://trademaster.pallabdas.me/#peek)*: the future is scrambled at 226 dates. No earlier decision changed. Two planted cheats were caught every time |
| Is it better than doing nothing clever? | [Results](https://trademaster.pallabdas.me/#results)*: with the same amount invested, we ended below three simple choices in practice and above all three in the final test |
| Does each risk rule earn its place? | [One rule off](https://trademaster.pallabdas.me/#rules-off)*: each rule switched off in turn. The stop cost us money in both periods, but it kept the worst trade at 0.75% of the balance. Five of the eleven never changed an order in either period |
| Was the test long enough to find anything? | [Could we notice?](https://trademaster.pallabdas.me/#noticing)*: yes for our target. A real 3.96% a year would be noticed almost every time. A real 1% a year would be noticed about 2 times in 10 |
| Did the risk rules save you? | [Crashes and limits](https://trademaster.pallabdas.me/#risk)*: mostly not. We held nothing in four of five crashes, because of the votes |
| Is it one lucky currency or year? | [Leaving one out](https://trademaster.pallabdas.me/#leaving-out)*: without any one currency it still made 9.8% to 12.9%. Its 9 best trades add up to the whole profit |
| Is it ready for real money? | [Before real money](https://trademaster.pallabdas.me/#ready)*: no. 3 of 12 checks are met |

<details>
<summary>15 more questions</summary>

| Your question | Where to look |
|---|---|
| Can I lose more than you planned? | [Your own trade](https://trademaster.pallabdas.me/#your-trade)*: draw a price and watch the size, stop and exit rules answer. In the final test, 9 of 382 trades lost more than planned |
| Would I do better? | [Your call first](https://trademaster.pallabdas.me/#calls)*: five hidden days, you against the system and a coin |
| Do you need all five factors? | [Pick your team](https://trademaster.pallabdas.me/#team)*: lock a team in, then open the final test |
| Is it only known currency factors? | [One bet or many](https://trademaster.pallabdas.me/#dollar)*: four plain baskets explain 12% of our monthly ups and downs. What is left could still be luck |
| How long would I have waited? | [The wait](https://trademaster.pallabdas.me/#waiting)*: 3.5 years in the middle case, before you were ahead for good |
| Do the big loss limits work? | [Bigger bets](https://trademaster.pallabdas.me/#fire-drill)*: our own bets never set off the 12% and 20% limits. At 3 times our bets, on the practice years, every limit fired, and the largest fall was 20.3%, not 36.0% |
| Where did the money go? | [Money](https://trademaster.pallabdas.me/#money): price, interest and costs, for each factor |
| Did it choose the right currencies? | [One bet or many](https://trademaster.pallabdas.me/#dollar)*: we found no sign of it. The dollar's direction made $202,010 before costs in the final test. Choosing between currencies lost $21,698 |
| What if your prices were worse? | [Worse fills](https://trademaster.pallabdas.me/#order-book)*: the final profit is gone when every order is 9 hundredths of a percent worse. Practice lost money anyway |
| Who is on the other side of a trade? | [The order book](https://trademaster.pallabdas.me/#order-book)*: made-up orders. Place one, or send one of our real orders, and see who you trade with |
| Would a textbook rule do better? | [Textbook rules](https://trademaster.pallabdas.me/#textbook)*: the best of 68 rules in practice made 16.2%, then lost 20.2%. None of the ten best made money later |
| Is there a better time to sell? | [When to sell](https://trademaster.pallabdas.me/#selling)*: 13 other ways, none clearly better or worse than ours |
| Do currencies have good months? | [Seasons and rate news](https://trademaster.pallabdas.me/#calendar)*: 8 of 108 stood out in practice. None stood out again |
| What stops a bad order? | [The order desk](https://trademaster.pallabdas.me/#desk)*: put a fault in a real order and send it. 9 of 14 kinds were stopped every time |
| Could news trade by itself? | [The news desk](https://trademaster.pallabdas.me/#news)*: made-up cards. News can make a position smaller, and never bigger |

</details>

## Tech stack

| Component | Purpose | License |
| --- | --- | --- |
| Python 3.11 or newer, NumPy | The trading engine, the tests against luck and the reports | PSF-2.0, BSD-3-Clause |
| uv | Installs the Python packages from `uv.lock` | MIT or Apache-2.0 |
| pytest, Ruff | Python tests and lint | MIT |
| React, TypeScript | The website, the dashboard and the practice exchange | MIT, Apache-2.0 |
| Vite, Vitest | Web build and web tests | MIT |
| Tailwind CSS, Base UI, Motion | Styling, accessible controls and animation | MIT |
| Recharts, Lightweight Charts | Charts | MIT, Apache-2.0 |
| IBM Plex Sans, Lucide | Font and icons | OFL-1.1, ISC |

## Quick start

You need Python 3.11 or newer and [uv](https://docs.astral.sh/uv/). No account or API key is needed, and no internet after `uv sync`.

```bash
git clone https://github.com/PDGamerSG/trademaster.git
cd trademaster
uv sync
uv run lab doctor          # checks your setup
uv run showwork backtest   # about half a minute, writes reports/development.md
```

To see the website, you also need Node 22.13 or newer:

```bash
cd web
npm ci
npm run dev                # http://localhost:5173
```

### Commands to try

```bash
uv run showwork explain 2008-10-08 AUD
uv run showwork verify --period final
uv run showwork drills
uv run showwork classroom
uv run afterwards peeking
uv run afterwards try decision.enter_votes=3
uv run orderbook demo
uv run lab selling
uv run lab rule examples/rules/slow_average.py
```

| Command | What it does |
| --- | --- |
| `showwork explain` | Says why the system did what it did on one day |
| `showwork verify` | Replays the practice years and checks every saved decision, trade and balance. `--period final` does the same for the final test |
| `showwork drills` | Replays famous failures with each control off and on |
| `showwork classroom` | Runs the fake test on made-up school data |
| `afterwards peeking` | Scrambles the future and stops with an error if an earlier decision changes. Takes one to two minutes |
| `afterwards try` | Shows what a change would have done in the practice years, and changes nothing. Put quotes around a list: `"trend.lookbacks=[10, 42, 126]"` |
| `orderbook demo` | Shows how buyers and sellers meet, with made-up orders |
| `lab` | Repeats the tests of the Lab chapter, all of them or one by name |
| `lab rule` | Tests a rule of your own the way we tested ours. See [Add a rule in five minutes](docs/ADD_A_RULE.md) |

`afterwards` holds what we added after the final test.

### Checks

From the repository root:

```bash
uv run ruff check .
uv run pytest -q
```

From `web/`:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

[The check workflow](.github/workflows/check.yml) runs all six on every pull request and on every push to `main`.

### Deploy

[render.yaml](render.yaml) describes the live site: a static site on Render, built with `npm ci && npm run build` in `web/`. The data files are committed, so the build needs only Node. Render also passes on five read-only price addresses from Backpack Exchange for the live part of the practice exchange.

## Repository map

| Path | What it holds |
| --- | --- |
| `rules.toml` | Every number the system uses |
| `data/raw/` | The official data files. [Sources and terms](data/README.md) |
| `src/showwork/` | The trading engine, the tests against luck and the reports. Frozen before the final test |
| `src/afterwards/` | Checks added after the final test |
| `src/lab/` | Other ideas, tested after the final test, and the dashboard's data |
| `src/orderbook/` | A teaching order book with made-up orders, not used by the backtest |
| `web/` | The website, the dashboard and the practice exchange |
| `tests/` | The Python tests |
| `examples/rules/` | Four rule files to start from, one of them a cheat |
| `reports/` | [The practice report](reports/development.md) and [the final report](reports/final.md) |
| `freeze.json`, `final_receipt.json` | The fingerprints taken before the final test, and its receipt |
| `submission/` | The one-page summary |
| `pitch/` | [The proposal](#proposal): one page, the full slides and the diagrams. The site serves copies of both PDFs from `web/public/` |
| `docs/` | The documents listed below |

The project was called Show Your Work until 28 December 2026. The `showwork` command and the files frozen before the final test keep the old name. The old address still works.

## Documentation

- [Fifteen questions about the system](docs/QUESTIONS.md), each with a short answer and its proof
- [The brief, line by line](docs/BRIEF.md): what Problem 1 asks for, and where to find it
- [Design](docs/DESIGN.md): how it works, what we left out, and the code map
- [Making a small change](docs/CHANGING_IT.md), with the result to expect
- [Add a rule in five minutes](docs/ADD_A_RULE.md)
- [The five factors, and the best case against each](docs/FACTORS.md)
- [What we said before looking](docs/PREREGISTRATION.md)
- [How to read the results](docs/HOW_TO_READ_RESULTS.md)
- [The experiment register](docs/EXPERIMENTS.md): every test in the Lab, failures included
- [Before any real money](docs/BEFORE_REAL_MONEY.md)
- [The practice exchange](docs/EXCHANGE.md): simulated, past and live prices. Not part of the test
- [The order book](docs/ORDER_BOOK.md): how buyers and sellers meet, explained in a minute. A teaching model, not part of the test
- [The website's data files](docs/WEB_DATA.md)
- [Data and sources](data/README.md)
- [What we read, and what we did with it](docs/research/README.md)
- [AI log](docs/AI_LOG.md)

## Known limits

- **It is not ready for real money.** [3 of 12 checks](docs/BEFORE_REAL_MONEY.md) are met.
- **Luck is not ruled out.** One factor of five, Value, did better than luck in the final test. None did in practice.
- **The prices are reference rates.** There is one a day for each currency, and nobody can count on trading at it. The final profit is gone if every order fills 9 hundredths of a percent worse.
- **The positions are mostly one bet on the dollar.** We found no sign that the system chooses currencies well.
- **The result depends on the interest rates we used.** With a dollar rate 0.25 points lower, the final test makes 5.9%, not 12.4%.
- **The lock shows the order of events, not that nobody looked.** The raw files up to December 2026 were in the repository from the start.

[The design notes](docs/DESIGN.md#known-weak-points) list every weak point we know.

## License

The code is under the [MIT License](LICENSE). The files in `data/raw/` keep the terms of the organisations that publish them, listed in [data and sources](data/README.md).
