import { createElement } from "react"
import { ArrowRightIcon } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { CHAPTERS } from "@/lib/chapters"
import { load } from "@/lib/data"
import { CURRENCY_NAMES } from "@/lib/day"
import { count } from "@/lib/format"
import { iconOf } from "@/lib/icons"
import type { Period } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"

interface Tool {
  id: string
  title: string
  text: string
  link: string
  /** What the picture shows, for somebody who cannot see it. */
  alt: string
  size: [width: number, height: number]
  wide?: boolean
}

/** Each picture is the tool itself. scripts/screens.mjs takes them again. */
const TOOLS: Tool[] = [
  {
    id: "overview",
    title: "Go back to any day",
    text: "See the balance, the open positions and the reason for each one, as they stood on that day.",
    link: "Open the overview",
    alt: "The balance of the system over ten years, beside three simple choices",
    size: [1770, 930],
    wide: true,
  },
  {
    id: "trades",
    title: "Check every trade",
    text: "Filter and sort all of them, and read the full bill for each one.",
    link: "Open the trades",
    alt: "A list of trades with the day, the profit and why each one closed",
    size: [1140, 930],
  },
  {
    id: "builder",
    title: "Build your own rules",
    text: "Change the votes, the sizes and the stops. The test runs again in your browser.",
    link: "Open the rule builder",
    alt: "The result of a system you built, beside ours",
    size: [1140, 930],
  },
  {
    id: "shock",
    title: "Make the prices jump",
    text: "Move any currency on any day. See the loss, and what the safety rules would do.",
    link: "Open the shock tester",
    alt: "A price shock on one day, with the loss at the next two prices",
    size: [1770, 930],
    wide: true,
  },
  {
    id: "mix",
    title: "Mix different systems",
    text: "Split the money between simple systems, and see if practice can choose the split.",
    link: "Open the mixer",
    alt: "Six ways to split the money, with practice and the final test side by side",
    size: [1770, 930],
  },
  {
    id: "exchange",
    title: "Trade with fake money",
    text: "A practice exchange with a chart, an order book and made-up prices. No order is ever sent.",
    link: "Open the practice exchange",
    alt: "A trading screen with a price chart, an order book and an order form",
    size: [1770, 930],
  },
]

const addressOf = (id: string) => `dashboard/#/${id}`

/** Below the first screen: what is in the dashboard, and the way to each part of it. */
export function Features({ periods }: { periods: Period[] }) {
  return (
    <>
      <Numbers periods={periods} />
      <section aria-labelledby="tools-title" className="shell pt-20 lg:pt-28">
        <Heading id="tools-title" title="Work with the system yourself">
          Six tools in the dashboard. None of them can place a real order.
        </Heading>
        <ul className="mt-9 grid gap-4 md:grid-cols-2 lg:mt-12 lg:grid-cols-6 lg:gap-5">
          {TOOLS.map((tool, i) => (
            <ToolCard key={tool.id} tool={tool} half={i > 3} />
          ))}
        </ul>
      </section>
      <section
        aria-labelledby="evidence-title"
        className="shell pt-24 lg:pt-32"
      >
        <Heading id="evidence-title" title="Then check the evidence">
          Seven questions a careful person would ask. Each one has its own page.
        </Heading>
        <ul className="mt-9 border-b border-border lg:mt-12">
          {CHAPTERS.map((c) => {
            const Icon = iconOf(c.id)
            return (
              <li
                key={c.id}
                className="grid gap-x-10 gap-y-3 border-t border-border py-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center lg:py-6"
              >
                <a
                  href={`dashboard/#${c.id}`}
                  data-slot="chapter"
                  className="group flex items-center gap-4 rounded-lg"
                >
                  <Icon
                    aria-hidden="true"
                    className="size-6 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground"
                  />
                  <span className="text-xl leading-tight font-medium tracking-tight sm:text-2xl">
                    {c.question}
                  </span>
                  <ArrowRightIcon
                    aria-hidden="true"
                    className="size-5 shrink-0 text-muted-foreground transition-[translate,color] duration-200 group-hover:translate-x-1 group-hover:text-foreground motion-reduce:transition-none max-lg:ml-auto"
                  />
                </a>
                <ul className="flex flex-wrap gap-2 max-sm:hidden lg:justify-end">
                  {c.sections.map(([id, name]) => {
                    const Small = iconOf(id)
                    return (
                      <li key={id}>
                        <a
                          href={`dashboard/#${id}`}
                          data-slot="section"
                          className="flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-panel px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:border-input hover:bg-raised hover:text-foreground"
                        >
                          <Small aria-hidden="true" className="size-3.5" />
                          {name}
                        </a>
                      </li>
                    )
                  })}
                </ul>
              </li>
            )
          })}
        </ul>
      </section>
      <section className="shell flex flex-col items-center py-24 text-center lg:py-36">
        <h2 className="text-[2rem] leading-[1.1] tracking-[-0.03em] sm:text-5xl">
          Doubt it? Look inside.
        </h2>
        <a
          href="dashboard/"
          data-slot="button"
          className={cn(buttonVariants(), "mt-8 h-12 px-6")}
        >
          Open the dashboard
        </a>
      </section>
    </>
  )
}

function Heading({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: string
}) {
  return (
    <>
      <h2
        id={id}
        className="text-[2rem] leading-[1.1] tracking-[-0.03em] sm:text-5xl"
      >
        {title}
      </h2>
      <p className="mt-4 max-w-[36rem] text-lg leading-7 text-muted-foreground">
        {children}
      </p>
    </>
  )
}

function ToolCard({ tool, half }: { tool: Tool; half: boolean }) {
  return (
    <li
      className={cn(
        "flex",
        half ? "lg:col-span-3" : tool.wide ? "lg:col-span-4" : "lg:col-span-2"
      )}
    >
      <a
        href={addressOf(tool.id)}
        data-slot="tool"
        className="panel group flex w-full flex-col overflow-hidden transition-colors hover:border-input"
      >
        <span className="flex grow flex-col p-5 sm:p-6">
          <span className="flex items-center gap-2.5 text-xl leading-tight font-semibold tracking-tight">
            {createElement(iconOf(tool.id), {
              "aria-hidden": true,
              className: "size-5 text-muted-foreground",
            })}
            {tool.title}
          </span>
          <span className="mt-2 max-w-[34rem] text-muted-foreground">
            {tool.text}
          </span>
          <span className="mt-3 flex items-center gap-1.5 text-base font-semibold">
            {tool.link}
            <ArrowRightIcon
              aria-hidden="true"
              className="size-4 transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none"
            />
          </span>
        </span>
        <img
          src={`screens/${tool.id}.webp`}
          alt={tool.alt}
          width={tool.size[0]}
          height={tool.size[1]}
          loading="lazy"
          decoding="async"
          className="ml-5 h-60 w-[calc(100%-1.25rem)] rounded-tl-lg border-t border-l border-border object-cover object-left-top sm:ml-6 sm:h-72 sm:w-[calc(100%-1.5rem)]"
        />
      </a>
    </li>
  )
}

/** Four facts, worked out from the same files as the dashboard. */
function Numbers({ periods }: { periods: Period[] }) {
  const summaries = useData(`summaries/${periods.join()}`, () =>
    Promise.all(periods.map(load.summary))
  )
  const factors = useData("factors/final", () => load.factors("final"))
  const s = summaries.status === "ready" ? summaries.data : null
  const years =
    s && Number(s.at(-1)!.end.slice(0, 4)) - Number(s[0].start.slice(0, 4)) + 1
  const facts: [string | null, string][] = [
    [
      s && count(s.reduce((sum, x) => sum + x.trades, 0)),
      "trades, each with its reason",
    ],
    [years ? String(years) : null, "years of real daily prices"],
    [
      String(Object.keys(CURRENCY_NAMES).length),
      "currencies against the dollar",
    ],
    [
      factors.status === "ready" ? count(factors.data[0]?.fakes) : null,
      "fakes that each factor must beat",
    ],
  ]
  return (
    <dl className="shell grid grid-cols-2 gap-x-6 gap-y-8 pt-16 lg:grid-cols-4 lg:pt-24">
      {facts.map(([value, name]) => (
        <div key={name} className="flex flex-col-reverse justify-end">
          <dt className="mt-1 text-base text-muted-foreground">{name}</dt>
          <dd className="min-h-[1em] text-4xl leading-none font-semibold tracking-[-0.03em] sm:text-5xl">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
