import { Part } from "@/components/section"
import { Await } from "@/components/states"
import { load } from "@/lib/data"
import { count, percent, signedPercent } from "@/lib/format"
import type { KnownFactors as Facts, Period } from "@/lib/types"
import { useData } from "@/lib/use-data"

/** What is left of the result once four plain currency baskets have explained their part. */
export function KnownFactors({ period }: { period: Period }) {
  const data = useData(`known-factors/${period}`, async () => {
    const [ours, practice] = await Promise.all([
      load.knownFactors(period),
      load.knownFactors("development"),
    ])
    return { ours, practice }
  })
  return (
    <Part title="Is it only known currency factors?">
      <Await from={data} what="the known factors" height={[668, 358]}>
        {({ ours, practice }) => (
          <div className="max-w-[42rem] space-y-3">
            <p>
              Carry, momentum and value are well known. So we built a plain
              basket of each, and one that holds all nine currencies.{" "}
              <strong>
                Together they explain {percent(ours.explained, 0)} of our
                monthly ups and downs. They leave {signedPercent(ours.left)} a
                year unexplained
              </strong>{" "}
              (likely range {signedPercent(ours.low)} to{" "}
              {signedPercent(ours.high)}).
            </p>
            <p>{meaning(ours)}</p>
            <p>
              Low overlap is not proof of skill. Random trades would not look
              like these baskets either. Our bet on the dollar also changes
              sides, and a basket that never does cannot see that.
              {period === "final" &&
                ` With momentum over twelve months, not three, ${signedPercent(ours.slower_momentum.left)} a year is left. The same check on the practice years leaves ${signedPercent(practice.left)}.`}
            </p>
            <p>
              Half of our trades closed within {count(ours.holding.middle)}{" "}
              trading days. The average was {count(ours.holding.average)}. In a
              year, all buys and sells added up to about{" "}
              {count(ours.holding.traded_a_year)} times the balance.
            </p>
            <p className="text-base leading-6 text-muted-foreground">
              We looked at this after the result. The baskets pay no costs. Our
              result does.
            </p>
          </div>
        )}
      </Await>
    </Part>
  )
}

function meaning({ explained, low, high }: Facts): string {
  const start =
    explained < 0.5
      ? "So our result is not a copy of them."
      : "So most of our ups and downs are theirs."
  if (low > 0) return `${start} What is left is above zero.`
  if (high < 0) return `${start} What is left is below zero.`
  return `${start} But the range includes zero, so luck could explain what is left.`
}
