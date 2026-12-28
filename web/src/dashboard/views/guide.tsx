import { createElement, type ReactNode } from "react"
import { CHAPTERS } from "@/lib/chapters"
import { ABOUT, ASKED, TESTS } from "@/lib/guide"
import { iconOf } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { hrefOf, sectionHref } from "../route"
import { TOOLS, type ViewProps } from "../views"

const NAMES = new Map<string, string>([
  ...TOOLS.map((v): [string, string] => [v.id, v.name]),
  ...CHAPTERS.flatMap((c) => c.sections),
])

/** The page for somebody who has never been here: what it is, what is where, and how we tested it. */
export default function Guide({ period }: ViewProps) {
  const hrefTo = (id: string) =>
    TOOLS.some((v) => v.id === id) ? hrefOf(id, period) : sectionHref(id)
  return (
    <>
      <Block id="guide-about" title="TradeMaster in one minute">
        <div className="max-w-[44rem] space-y-3 text-muted-foreground [&_strong]:text-foreground">
          <p>
            Once a day, <strong>five factors vote</strong> on nine currencies
            against the US dollar. The system then decides to BUY, SELL or STAY
            OUT, and writes down why.
          </p>
          <p>
            A good past result can be luck. So most of this site is about one
            question: <strong>can you believe it?</strong> We test every factor
            against 999 fakes of itself, and we show the answers we did not
            want.
          </p>
        </div>
        <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-1">
          {[
            ["guide-sections", "What each section does"],
            ["guide-tests", "How we tested it"],
            ["guide-brief", "What the problem asks"],
          ].map(([id, name]) => (
            <li key={id}>
              <button
                type="button"
                className="min-h-10 cursor-pointer font-medium underline underline-offset-4 hover:text-series"
                onClick={() => {
                  const title = document.getElementById(`${id}-title`)
                  title?.scrollIntoView({ block: "start" })
                  title?.focus({ preventScroll: true })
                }}
              >
                {name}
              </button>
            </li>
          ))}
        </ul>
      </Block>

      <Block id="guide-sections" title="What each section does">
        <Group name="Tools" about="Try the system yourself.">
          {TOOLS.map((v) => (
            <Row key={v.id} id={v.id} name={v.name} href={hrefTo(v.id)} />
          ))}
        </Group>
        {CHAPTERS.map((c) => (
          <Group
            key={c.id}
            name={c.name}
            about={c.question}
            href={sectionHref(c.id)}
          >
            {c.sections.map(([id, name]) => (
              <Row key={id} id={id} name={name} href={hrefTo(id)} />
            ))}
          </Group>
        ))}
      </Block>

      <Block id="guide-tests" title="How we tested our system">
        <p className="max-w-[42rem] text-muted-foreground">
          Seven questions to ask of any trading system. Some of our answers are
          not a yes.
        </p>
        <ul className="mt-6">
          {TESTS.map((t) => (
            <li
              key={t.question}
              className="grid gap-x-8 gap-y-2 border-t border-border py-5 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)_6rem]"
            >
              <h3 className="text-lg leading-snug">{t.question}</h3>
              <div className="max-w-[42rem]">
                <p className="text-muted-foreground">{t.test}</p>
                <p className="mt-1">
                  {t.result}{" "}
                  <a href={hrefTo(t.section)}>See {NAMES.get(t.section)}</a>
                </p>
              </div>
              <p
                className={cn(
                  "font-semibold max-lg:row-start-2 lg:text-right",
                  t.verdict !== "Yes" && "text-muted-foreground"
                )}
              >
                {t.verdict}
              </p>
            </li>
          ))}
        </ul>
      </Block>

      <Block id="guide-brief" title="What the problem asks, and our answer">
        <p className="max-w-[42rem] text-muted-foreground">
          Dumroo Hackathon 2026, Problem 1: a trading decision system with five
          factors.
        </p>
        <ul className="mt-6">
          {ASKED.map((a) => (
            <li
              key={a.asked}
              className="grid gap-x-8 gap-y-1 border-t border-border py-4 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]"
            >
              <h3 className="text-base leading-normal font-medium">
                {a.asked}
              </h3>
              <p className="max-w-[42rem] text-muted-foreground">
                {a.ours} <a href={hrefTo(a.see)}>See {NAMES.get(a.see)}</a>
              </p>
            </li>
          ))}
        </ul>
      </Block>
    </>
  )
}

function Block({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: ReactNode
}) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="panel mt-4 px-4 py-8 first:mt-0 sm:px-8 sm:py-10 lg:mt-5 lg:px-12"
    >
      <h2
        id={`${id}-title`}
        tabIndex={-1}
        className="mb-4 scroll-mt-16 text-2xl leading-[1.18] outline-none sm:text-[2rem]"
      >
        {title}
      </h2>
      {children}
    </section>
  )
}

function Group({
  name,
  about,
  href,
  children,
}: {
  name: string
  about: string
  href?: string
  children: ReactNode
}) {
  return (
    <div className="grid gap-x-8 gap-y-3 border-t border-border py-6 first-of-type:border-t-0 first-of-type:pt-2 lg:grid-cols-[minmax(0,3fr)_minmax(0,9fr)]">
      <div>
        <h3 className="text-xl leading-tight">
          {href ? <a href={href}>{name}</a> : name}
        </h3>
        <p className="mt-1 text-muted-foreground">{about}</p>
      </div>
      <ul className="grid gap-x-8 gap-y-1 xl:grid-cols-2">{children}</ul>
    </div>
  )
}

function Row({ id, name, href }: { id: string; name: string; href: string }) {
  return (
    <li>
      <a
        href={href}
        className="-mx-3 flex gap-3 rounded-lg px-3 py-2.5 no-underline! transition-colors hover:bg-raised"
      >
        {createElement(iconOf(id), {
          "aria-hidden": true,
          className: "mt-1 size-4.5 shrink-0 text-muted-foreground",
        })}
        <span>
          <span className="block font-medium">{name}</span>
          <span className="block text-muted-foreground">{ABOUT[id]}</span>
        </span>
      </a>
    </li>
  )
}
