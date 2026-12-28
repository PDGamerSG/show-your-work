# The practice exchange

One page, three sections. [Open it](https://trademaster.pallabdas.me/dashboard/#/exchange).

| | Simulated | Historical | Latest |
|---|---|---|---|
| Opens first | Yes | After a click | After a click |
| Prices | Made up, by a program in your browser | Real, one a day, from the European Central Bank | Real and live, from Backpack Exchange |
| Markets | The nine currencies of our test | The same nine, 2005 to 2026 | Crypto |
| What you can do | Trade, with $10,000 of fake money | Pick a day, and see what our system decided | Watch only |
| Asks another site | Never | Never | Yes |

**Trading here uses simulated prices only.** The system and its test use the historical prices. They never see the simulated or the latest ones.

## Simulated: trade with fake money

- Buy and sell with limit, market, post only, IOC and FOK orders.
- After each trade, "What happened" shows who your order met, price by price, what crossing the gap cost, and the fee.
- See your open orders, trades, fees and balances. They stay in your browser and go nowhere else.

**How the prices are made.** Each currency starts from its last price in our test, on 24 December 2026. Slow waves with fast ones on top then move it. A day moves about 1%, more than a real currency, so that you see something happen. The gap on each side of the middle price is what our test charges for one order. A test checks both against the test's own files.

Everything is worked out from the clock. So the price, the chart, the order book and the trades always agree, and every visitor sees the same market.

## Historical: the prices our test used

- Every daily price from 3 January 2005 to 24 December 2026, for nine currencies.
- Pick a day with the date box, the buttons or a click on the chart. A weekend shows the last price before it.
- "See what our system decided that day" opens that day and that currency in [One day](https://trademaster.pallabdas.me/#day).

There is one price a day, so each price is drawn as a step until the next. Nothing is made up in between. There is no order book either, so there is nothing to trade against. [A test](../tests/test_past_prices.py) works out every price again from the central bank's file.

## Latest: watch live prices

This section shows a real order book, real trades and a chart. Fake trading on live prices can be added later. It takes one switch, `TRADING.live` in [modes.ts](../web/src/exchange/lib/modes.ts), and the tests already run with it on.

```mermaid
flowchart LR
  D[Simulated prices<br>made in the browser] --> S[One price source]
  L[Latest prices<br>read only] --> S
  S --> C[A copy of the order book]
  C -->|simulated only, for now| F[The fake book]
  Y[Your order] --> F
  F --> B[Your fake balances]
  H[Historical prices<br>one a day] --> O[What our system decided]
```

## How a fake order trades

1. We load the whole book once, then apply each numbered change. If a number is missing, we load it again.
2. The best 60 prices on each side are copied into our own [order book](ORDER_BOOK.md).
3. Your order goes into that book. It trades by the same rules: best price first, then first come, first served.
4. What you buy stays bought. That size is missing from the fake book until the level it came from goes.

Fees are Backpack's lowest published tier in December 2026: 0.08% if your order waited, 0.10% if it traded at once.

## Can you trust the balances?

- Money is counted in whole millionths of a dollar and amounts in whole lots, so nothing is lost to rounding.
- A second set of books adds up every trade again. In the tests it must match after each of 6,000 random moves.
- An edited or damaged saved account is refused, and you start with a new one.
- Live prices would have their own account, so fake money from one section can never mix with another.

## What is not real

- **Simulated prices teach how an order trades, not how to make money.** No pattern in them means anything.
- **Your orders do not move the price.** A large real order would.
- **Your place in line is a guess.** A waiting order trades only when a price reaches it from the other side. That leans against you.
- **Waiting orders work only while their market is open** on your screen.

## Safety

- Nothing on the page can place a real order. It has no key and no sign-in, and the live connection only asks to listen.
- [render.yaml](../render.yaml) passes on five read-only addresses, because Backpack does not let other pages read its answers directly.
- When you open the latest prices, your browser connects to Backpack for prices and coin pictures, so Backpack can see your internet address. The other two sections and the rest of the site do not do this.
- We are not part of Backpack Exchange. We found no rule on showing its public prices, but could not open its full user agreement.

## Run it here

```bash
cd web && npm ci && npm run dev
```

Then open `http://localhost:5173/exchange/`.
