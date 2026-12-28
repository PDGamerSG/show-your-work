import { PassMark } from "@/components/marks"
import { Section } from "@/components/section"
import { Await, Nothing } from "@/components/states"
import { load } from "@/lib/data"
import { useData } from "@/lib/use-data"

export function Drills() {
  const data = useData("drills", load.drills)
  return (
    <Section
      id="drills"
      title="Famous failures, replayed on purpose"
      intro={
        <p>
          We broke the system in ways that have cost other people money, first
          without the control and then with it.
        </p>
      }
    >
      <Await from={data} what="the drills" height={[2913, 1799]}>
        {(drills) =>
          drills.length === 0 ? (
            <Nothing title="No drills yet">
              Run "showwork drills" to replay the failures.
            </Nothing>
          ) : (
            <ul className="max-w-4xl border-t border-border">
              {drills.map((d) => (
                <li key={d.id} className="border-b border-border py-7">
                  <h3 className="text-2xl leading-tight">{d.title}</h3>
                  <p className="mt-2 max-w-[42rem]">{d.story}</p>
                  <p className="mt-2 max-w-[42rem]">
                    <strong>What we did:</strong> {d.injected}
                  </p>
                  <dl className="mt-4 grid gap-x-10 gap-y-4 sm:grid-cols-2">
                    <div className="border-l-2 border-noview pl-4">
                      <dt className="font-bold">Without the control</dt>
                      <dd>{d.without_control}</dd>
                    </div>
                    <div className="border-l-2 border-foreground pl-4">
                      <dt className="font-bold">With the control</dt>
                      <dd>
                        {d.with_control}
                        {d.id === "knight" &&
                          " The two sets of books must agree to one cent, so the run stops that day."}
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-4 flex items-start gap-2">
                    <PassMark passed={d.passed} className="mt-1" />
                    <span>
                      <strong>{d.passed ? "Caught" : "Not caught"}</strong> by:{" "}
                      {d.caught_by}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          )
        }
      </Await>
    </Section>
  )
}
