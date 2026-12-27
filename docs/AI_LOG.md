# AI log

What AI did, what it got wrong, and what was changed or rejected.

| When (IST) | Tool | What it did | What was wrong, changed or rejected |
|---|---|---|---|
| 27 Dec, evening | Claude Opus 5.6 | Compared the three problems and read public rival projects | First recommended the AI-agents problem. Changed to trading after a fuller count of rivals |
| 27 Dec, 23:25 | 5 Claude Opus and 3 GPT-6.3 Astra research agents | Wrote the reports in `docs/research/` | They disagreed. One picked US funds, one picked G10 currencies, one picked dollar-yen inside the Tokyo day. We chose G10 currencies because the data can be republished |
| 27 Dec, 23:40 | GPT-6.3 Astra | Tried its own dollar-yen idea on 2008 to 2017 and reported a loss of 1.4% | Rejected. Its own test showed four of five factors hurt |
| 27 Dec, 23:40 | GPT-6.3 Astra | Showed by simulation that a random factor can raise profit when removed-factor tests are used | Kept. This is why every factor faces fakes |
| 28 Dec, 00:00 | Claude Opus 5.6 | Wrote the design, the rules file and the predictions before any result existed | Rejected from the reports: a permanent stop after a 12% fall, copied hedge-fund limits, and calling fake tests "first" |
