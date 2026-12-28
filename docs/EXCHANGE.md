# The practice exchange

Real prices, fake money. [Open it](https://showyourwork.pallabdas.me/exchange/).

**It is not part of the trading system or its test.** The system uses past data only, and never sees these prices. This is a place to see how orders meet, with prices that move.

## What you can do

- See every market Backpack lists, with real prices. Search, sort and star them.
- See the real order book beside a fake copy of it, the real trades and a price chart.
- Buy and sell in the fake book with $10,000 of fake money: limit, market, post only, IOC and FOK.
- See your open orders, trades, fees and balances. They stay in your browser and go nowhere else.

## How a fake order trades at a real price

```mermaid
flowchart LR
  R[Backpack's public prices] -->|read only| C[A copy of the real book]
  C -->|5 times a second| F[The fake book]
  Y[Your order] --> F
  F --> B[Your fake balances]
```

1. We load the whole real book once, then apply each numbered change. If a number is missing, we load it again.
2. The best 60 prices on each side are copied into our own [order book](ORDER_BOOK.md), five times a second.
3. Your order goes into that book. It trades by the same rules: best price first, then first come, first served.
4. What you buy stays bought. That size is missing from the fake book until the real level goes.

Fees are Backpack's lowest published tier in December 2026: 0.08% if your order waited, 0.10% if it traded at once.

## Can you trust the balances?

- Money is counted in whole millionths of a dollar and coins in whole lots, so nothing is lost to rounding.
- A second set of books adds up every trade again. In the tests it must match after each of 6,000 random moves.
- An edited or damaged saved account is refused, and you start with a new one.
- The copy of the real book matched Backpack's own after 40 recorded seconds, level by level.

If prices stop for 15 seconds, trading pauses. It starts again from a new copy of the real book.

## What is not real

- **Your orders change nothing.** A real order of the same size could move the price.
- **Your place in line is a guess.** We cannot see who waits ahead of you, so a waiting order trades only when a real price reaches it from the other side. That leans against you.
- **Waiting orders work only while their market is open** on your screen.
- **Perpetuals can be watched, not traded.** They need margin, funding and forced closing.

## Safety

- Nothing on the page can place a real order. It has no key and no sign-in, and the live connection only asks to listen.
- [render.yaml](../render.yaml) passes on five read-only addresses, because Backpack does not let other pages read its answers directly.
- Your browser connects to Backpack for live prices and coin pictures, so Backpack can see your internet address. The rest of the site does not do this.
- We are not part of Backpack Exchange. We found no rule on showing its public prices, but could not open its full user agreement.

## Run it here

```bash
cd web && npm ci && npm run dev
```

Then open `http://localhost:5173/exchange/`.
