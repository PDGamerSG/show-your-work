import { Backers } from "@/components/backers"
import { VerdictMark } from "@/components/marks"
import { Section } from "@/components/section"
import { Await, Nothing } from "@/components/states"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { load } from "@/lib/data"
import { count, signedPercent } from "@/lib/format"
import { oneYearNote, verdictKind } from "@/lib/lineup"
import type { Factor, Period } from "@/lib/types"
import { useData } from "@/lib/use-data"

const range = (f: Factor) =>
  f.removal_low === null || f.removal_high === null
    ? "no range"
    : `${signedPercent(f.removal_low)} to ${signedPercent(f.removal_high)}`
const beaten = (f: Factor) =>
  f.fakes_beaten === null
    ? "not available"
    : `${count(f.fakes_beaten)} of ${count(f.fakes)}`

const Verdict = ({ f }: { f: Factor }) => (
  <span className="flex items-start gap-2 leading-snug font-bold">
    <VerdictMark kind={verdictKind(f.verdict)} />
    {f.verdict}
  </span>
)

function OneYear({ f }: { f: Factor }) {
  const note = oneYearNote(f.best_year, f.best_year_share)
  return (
    note && (
      <span className="mt-1 block text-base leading-snug text-muted-foreground">
        {note}
      </span>
    )
  )
}

export function Factors({ period }: { period: Period }) {
  const data = useData(`factors/${period}`, () => load.factors(period))
  const list = data.status === "ready" ? data.data : []
  const tested = list.some((f) => f.fakes_beaten !== null)
  const helped = list.filter((f) => verdictKind(f.verdict) === "better").length
  return (
    <Section
      id="factors"
      lines={[2, 1]}
      title={
        tested
          ? `${count(helped)} of ${count(list.length)} factors did better than luck`
          : "The five factors"
      }
      intro={
        <p>
          Taking a factor out can mislead: an extra vote changes how often two
          votes agree, so even a random factor can seem to help. That is why the
          last word goes to the fakes.
        </p>
      }
    >
      <Await from={data} what="the factors" height={[1473, 707]}>
        {(factors) =>
          factors.length === 0 ? (
            <Nothing title="No factor tests yet">
              They have not been run for this period.
            </Nothing>
          ) : (
            <>
              <Table className="hidden lg:table">
                <TableCaption className="text-left text-base">
                  Profits are yearly, in percent of the balance. The range is
                  where 95% of repeated estimates fall.
                </TableCaption>
                <TableHeader>
                  <TableRow className="border-foreground/40">
                    <TableHead className="w-[34%] pl-0">
                      Factor and why it might work
                    </TableHead>
                    <TableHead>Profit lost without it</TableHead>
                    <TableHead>Fair share</TableHead>
                    <TableHead>Fakes beaten</TableHead>
                    <TableHead className="w-[19%] pr-0">Verdict</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {factors.map((f) => (
                    <TableRow key={f.factor}>
                      <TableHead
                        scope="row"
                        className="py-4 pl-0 align-top font-normal"
                      >
                        <strong className="font-heading text-xl">
                          {f.name}
                        </strong>
                        <span className="block leading-snug">{f.question}</span>
                        <span className="mt-1 block text-base leading-snug text-muted-foreground">
                          {f.reason}
                        </span>
                      </TableHead>
                      <TableCell>
                        <span className="font-mono">
                          {signedPercent(f.removal_lift)}
                        </span>
                        <span className="block text-base leading-snug text-muted-foreground">
                          {range(f)}
                        </span>
                      </TableCell>
                      <TableCell className="font-mono">
                        {signedPercent(f.fair_share)}
                      </TableCell>
                      <TableCell className="font-mono">{beaten(f)}</TableCell>
                      <TableCell className="pr-0">
                        <Verdict f={f} />
                        <OneYear f={f} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <ul className="border-t border-foreground/40 lg:hidden">
                {factors.map((f) => (
                  <li key={f.factor} className="border-b border-border py-5">
                    <h3 className="text-xl">{f.name}</h3>
                    <p className="leading-snug">{f.question}</p>
                    <p className="mt-1 text-base leading-snug text-muted-foreground">
                      {f.reason}
                    </p>
                    <dl className="mt-3 grid max-w-xl grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-base">
                      <dt>Profit lost without it</dt>
                      <dd className="text-right font-mono">
                        {signedPercent(f.removal_lift)}
                      </dd>
                      <dt>Likely range</dt>
                      <dd className="text-right font-mono">{range(f)}</dd>
                      <dt>Fair share</dt>
                      <dd className="text-right font-mono">
                        {signedPercent(f.fair_share)}
                      </dd>
                      <dt>Fakes beaten</dt>
                      <dd className="text-right font-mono">{beaten(f)}</dd>
                      <dt>Verdict</dt>
                      <dd className="flex justify-end">
                        <Verdict f={f} />
                      </dd>
                    </dl>
                    <OneYear f={f} />
                  </li>
                ))}
              </ul>
              <p className="mt-5 max-w-[42rem]">
                <strong>Fair share</strong> tries every mix of the five factors
                and splits the profit between them. The five shares add up to
                the full result of the test, which runs without the
                account-level pauses.
              </p>
            </>
          )
        }
      </Await>
      <Backers period={period} />
    </Section>
  )
}
