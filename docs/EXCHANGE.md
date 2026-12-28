# The practice exchange

One page, two halves. [Open it](https://showyourwork.pallabdas.me/exchange/).

| | Dummy data | Live data |
|---|---|---|
| Opens first | Yes | Only after a click |
| Prices | Made up, by a program in your browser | Real, from Backpack Exchange |
| Markets | The nine currencies of our test, against the dollar | Crypto |
| Can you trade? | Yes, with $10,000 of fake money | No, watch only |
| Asks another site | Never | Yes |

**It is not part of the trading system or its test.** The system uses past data only, and never sees either half. Trading here uses simulated prices only.

## Trade with dummy prices

- Buy and sell with limit, market, post only, IOC and FOK orders.
- After each trade, "What happened" shows who your order met, price by price, what crossing the gap cost, and the fee.
- See your open orders, trades, fees and balances. They stay in your browser and go nowhere else.

**How the prices are made.** Each currency starts from its last price in our test, on 24 December 2026. Slow waves with fast ones on top then move it. A day moves about 1%, more than a real currency, so that you see something happen. The gap on each side of the middle price is what our test charges for one order. A test checks both against the test's own files.

Everything is worked out from the clock. So the price, the chart, the order book and the trades always agree, and every visitor sees the same market.

## Watch live prices

The live half shows a real order book, real trades and a chart. Fake trading on live prices can be added later. It takes one switch, `TRADING.live` in [modes.ts](../web/src/exchange/lib/modes.ts), and the tests already run with it on.

```mermaid
flowchart LR
  D[Dummy prices<br>made in the browser] --> S[One price source]
  L[Live prices<br>read only] --> S
  S --> C[A copy of the order book]
  C -->|dummy only, for now| F[The fake book]
  Y[Your order] --> F
  F --> B[Your fake balances]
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
- Each half would have its own account, so dummy money can never mix with live prices.

## What is not real

- **Dummy prices teach how an order trades, not how to make money.** No pattern in them means anything.
- **Your orders do not move the price.** A large real order would.
- **Your place in line is a guess.** A waiting order trades only when a price reaches it from the other side. That leans against you.
- **Waiting orders work only while their market is open** on your screen.

## Safety

- Nothing on the page can place a real order. It has no key and no sign-in, and the live connection only asks to listen.
- [render.yaml](../render.yaml) passes on five read-only addresses, because Backpack does not let other pages read its answers directly.
- When you open the live half, your browser connects to Backpack for prices and coin pictures, so Backpack can see your internet address. The dummy half and the rest of the site do not do this.
- We are not part of Backpack Exchange. We found no rule on showing its public prices, but could not open its full user agreement.

## Run it here

```bash
cd web && npm ci && npm run dev
```

Then open `http://localhost:5173/exchange/`.
