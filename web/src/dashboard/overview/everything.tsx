import type { ReactNode } from "react"
import { PassMark, VerdictMark } from "@/components/marks"
import { PERIOD_NAMES } from "@/components/footer"
import { Await } from "@/components/states"
import { CHAPTERS } from "@/lib/chapters"
import { load } from "@/lib/data"
import { count, date } from "@/lib/format"
import { calendarTitle, loadCalendar } from "@/lib/lab-calendar"
import { deskTitle, loadDesk } from "@/lib/lab-desk"
import { loadNews, newsTitle } from "@/lib/lab-news"
import { loadReady, readyTitle } from "@/lib/lab-ready"
import { loadSelling, sellingTitle } from "@/lib/lab-selling"
import { loadTextbook, textbookTitle } from "@/lib/lab-textbook"
import { verdictKind } from "@/lib/lineup"
import type { Factor, Period, Summary } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { hrefOf, sectionHref } from "../route"
import { VIEWS } from "../views"
import { Panel } from "./panel"

/** A long detail is cut to its first sentence. Minus signs become real ones. */
export const shortDetail = (text: string) =>
  (text.length <= 90 ? text : (/^.*?\.(?=\s|$)/.exec(text)?.[0] ?? text))
    .trim()
    .replace(/-(?=\d)/g, "−")

/** A cut detail must not lose the part that says what the years never tested. */
export const untested = (text: string) => {
  const found = /Never needed, so not tested here: [^.]*\./.exec(text)
  return found && !shortDetail(text).includes(found[0]) ? ` ${found[0]}` : ""
}

/** Each finding comes from the function that titles its section, so the two always agree. */
const FINDINGS: Record<string, () => Promise<string>> = {
  textbook: () => loadTextbook().then(textbookTitle),
  selling: () => loadSelling().then(sellingTitle),
  calendar: () => loadCalendar().then(calendarTitle),
  desk: () => loadDesk().then(deskTitle),
  news: () => loadNews().then(newsTitle),
  ready: () => loadReady().then(readyTitle),
}

const LAB = CHAPTERS.find((chapter) => chapter.id === "lab")?.sections ?? []

function Line({
  mark,
  title,
  children,
}: {
  mark?: ReactNode
  title: ReactNode
  children: ReactNode
}) {
  return (
    <li className="flex gap-2.5 border-t border-border py-2 leading-5">
      {mark}
      <div>
        <p className="font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{children}</p>
      </div>
    </li>
  )
}

function Claims({ summary }: { summary: Summary }) {
  return (
    <ul>
      {summary.claims.map((c) => (
        <Line
          key={c.id}
          mark={
            <PassMark passed={c.passed} className="size-4 translate-y-0.5" />
          }
          title={c.claim}
        >
          {c.passed === null
            ? "Not checked."
            : c.passed
              ? "Passed."
              : "Failed."}{" "}
          {shortDetail(c.detail)}
          {untested(c.detail)}
        </Line>
      ))}
    </ul>
  )
}

const VERDICT_COLOUR = {
  better: "text-for",
  worse: "text-against",
  unsure: "text-noview",
}

function Verdicts({ factors }: { factors: Factor[] }) {
  return (
    <ul>
      {factors.map((f) => {
        const kind = verdictKind(f.verdict)
        return (
          <Line
            key={f.factor}
            mark={
              <VerdictMark
                kind={kind}
                className={`size-4 translate-y-0.5 ${VERDICT_COLOUR[kind]}`}
              />
            }
            title={`${f.name}: ${f.verdict.toLowerCase()}`}
          >
            It beat {count(f.fakes_beaten)} of its {count(f.fakes)} fakes.
          </Line>
        )
      })}
    </ul>
  )
}

function Finding({ id, name }: { id: string; name: string }) {
  const found = useData(`finding/${id}`, FINDINGS[id])
  return (
    <Line
      title={
        <a
          href={sectionHref(id)}
          className="pointer-coarse:inline-flex pointer-coarse:min-h-10 pointer-coarse:items-center"
        >
          {name}
        </a>
      }
    >
      <span className="block min-h-5">
        {found.status === "ready"
          ? `${found.data}.`
          : found.status === "loading"
            ? "Loading"
            : "This result could not be loaded."}
      </span>
    </Line>
  )
}

const links =
  "flex flex-wrap gap-x-5 [&_a]:inline-flex [&_a]:min-h-10 [&_a]:items-center sm:[&_a]:min-h-8"

export function Everything({ period }: { period: Period }) {
  const summary = useData(`summary/${period}`, () => load.summary(period))
  const factors = useData(`factors/${period}`, () => load.factors(period))
  const s = summary.status === "ready" ? summary.data : null
  return (
    <section aria-labelledby="everything" className="mt-12">
      <h2 id="everything" className="text-xl leading-7 sm:text-2xl">
        Everything we checked
      </h2>
      <p className="mt-1 mb-4 max-w-[42rem] text-muted-foreground">
        This part does not follow the chosen day. It describes the whole{" "}
        {period === "final" ? "final test" : "practice period"}
        {s && `, ${date(s.start)} to ${date(s.end)}`}, and the Lab covers both
        periods.
      </p>
      <div className="grid gap-px overflow-hidden rounded-xl border border-border bg-border split:grid-cols-3">
        <Panel
          level="h3"
          id="claims"
          title="Claims written before any result"
          aside={<a href={sectionHref("results")}>{PERIOD_NAMES[period]}</a>}
        >
          <Await from={summary} what="the claims" height={330}>
            {(data) => <Claims summary={data} />}
          </Await>
        </Panel>
        <Panel
          level="h3"
          id="verdicts"
          title="Does each factor beat its fakes?"
          aside={<a href={sectionHref("factors")}>Factors</a>}
        >
          <Await from={factors} what="the factors" height={305}>
            {(list) => <Verdicts factors={list} />}
          </Await>
        </Panel>
        <Panel
          level="h3"
          id="lab"
          title="Other ideas, tested after the result"
          aside={<a href={sectionHref("lab")}>Lab</a>}
        >
          <ul>
            {LAB.filter(([id]) => FINDINGS[id]).map(([id, name]) => (
              <Finding key={id} id={id} name={name} />
            ))}
          </ul>
        </Panel>
        <Panel
          level="h3"
          id="tools"
          title="Try it yourself"
          className="split:col-span-3"
        >
          <ul className="grid gap-x-8 gap-y-2 sm:grid-cols-2 split:grid-cols-5">
            {VIEWS.filter((v) => !["overview", "exchange"].includes(v.id)).map(
              (v) => (
                <li key={v.id}>
                  <a
                    href={hrefOf(v.id, period)}
                    className="font-medium pointer-coarse:inline-flex pointer-coarse:min-h-10 pointer-coarse:items-center"
                  >
                    {v.name}
                  </a>
                  <p className="text-sm leading-5 text-muted-foreground">
                    {v.what}
                  </p>
                </li>
              )
            )}
            <li>
              <a
                href="#/exchange"
                className="font-medium pointer-coarse:inline-flex pointer-coarse:min-h-10 pointer-coarse:items-center"
              >
                Practice exchange
              </a>
              <p className="text-sm leading-5 text-muted-foreground">
                Trade with fake money. It is apart from this test.
              </p>
            </li>
          </ul>
        </Panel>
        <Panel
          level="h3"
          id="sections"
          title="Every part of the test"
          className="split:col-span-3"
        >
          <dl className="grid gap-y-1 sm:grid-cols-[6rem_1fr]">
            {CHAPTERS.filter((c) => c.sections.length > 0).map((c) => (
              <div key={c.id} className="contents">
                <dt className="font-medium max-sm:mt-2 sm:leading-8">
                  {c.name}
                </dt>
                <dd className={links}>
                  {c.sections.map(([id, name]) => (
                    <a key={id} href={sectionHref(id)}>
                      {name}
                    </a>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
    </section>
  )
}
