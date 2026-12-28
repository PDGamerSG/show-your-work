import { useRef, useState, type ReactNode } from "react"
import { actionColour, PassMark, VoteShape } from "@/components/marks"
import { Fold } from "@/components/fold"
import { Part, Section } from "@/components/section"
import { Await } from "@/components/states"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { count, date, plural, signedPercent } from "@/lib/format"
import {
  actionName,
  changeDay,
  checkDiary,
  currencyName,
  decide,
  diaryWords,
  forge,
  loadNews,
  newsTitle,
  resultSentence,
  rowWords,
  shortLink,
  sizeWords,
  triedSentence,
  trustName,
  typeName,
  whoWrote,
  whySentence,
  type Card,
  type Case,
  type Diary as DiaryData,
  type Found,
  type News as NewsData,
  type Row,
  type Verdict,
  type Version,
} from "@/lib/lab-news"
import { canCheck } from "@/lib/receipt"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"

export function News() {
  const data = useData("lab/news", loadNews)
  const news = data.status === "ready" ? data.data : null
  return (
    <Section
      id="news"
      lines={[2, 2]}
      title={news ? newsTitle(news) : "What may news do to a position?"}
      intro={
        <>
          <p>
            <strong>
              Every card here is made up. There is no real news, person,
              newspaper or price in this section.
            </strong>{" "}
            The dates are in 2031, so nobody can mix them up with real days.
          </p>
          <p className="mt-3">
            A news desk writes a small card when something happens. A card can
            never place a trade. Plain code decides how far to trust it, and
            then it may only limit the size of a position.
          </p>
        </>
      }
      notes={
        news
          ? [
              ["Cards", "Made up"],
              ["Examples", count(news.cases.length)],
              ["Real money", "None"],
            ]
          : []
      }
    >
      <Await from={data} what="the made-up cards" height={[5160, 3593]}>
        {(n) => (
          <>
            <TryACard n={n} />
            <Playbook n={n} />
            <Desks n={n} />
            <Diary n={n} />
          </>
        )}
      </Await>
    </Section>
  )
}

function Pick<T extends string>({
  label,
  value,
  options,
  onPick,
  className,
}: {
  label: string
  value: T | null
  options: { id: T; name: string }[]
  onPick: (value: T) => void
  className: string
}) {
  return (
    <div>
      <p aria-hidden="true" className="text-base leading-6 font-bold">
        {label}
      </p>
      <ToggleGroup
        variant="outline"
        aria-label={label}
        value={value === null ? [] : [value]}
        onValueChange={([v]) => v && onPick(v as T)}
        className={cn("mt-2 grid w-full sm:flex sm:flex-wrap", className)}
      >
        {options.map((option) => (
          <ToggleGroupItem
            key={option.id}
            value={option.id}
            className="h-auto px-1.5 py-2 leading-tight whitespace-normal motion-reduce:transition-none sm:px-3"
          >
            {option.name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}

// ------------------------------------------------------------- one card

function TryACard({ n }: { n: NewsData }) {
  const [id, setId] = useState(n.cases[0].id)
  const picked = n.cases.find((c) => c.id === id) ?? n.cases[0]
  return (
    <Part title="Pick a made-up card">
      <Pick
        label="Card"
        value={id}
        options={n.cases}
        onPick={setId}
        className="grid-cols-2"
      />
      {/* Another card starts with its own sources and its own sceptic. */}
      <OneCard key={id} n={n} picked={picked} />
    </Part>
  )
}

const ANSWERS: { id: Verdict | "none"; name: string }[] = [
  { id: "none", name: "No answer yet" },
  { id: "agree", name: "Agree" },
  { id: "weaken", name: "Have doubts" },
  { id: "reject", name: "Reject" },
]

const SWITCH: { id: "on" | "off"; name: string }[] = [
  { id: "on", name: "On" },
  { id: "off", name: "Off, plain rules" },
]

function OneCard({ n, picked }: { n: NewsData; picked: Case }) {
  const [main, ...others] = picked.cards
  const written = {
    who: whoWrote(n, main),
    verdict: picked.reviews[0]?.verdict ?? null,
  }
  const [who, setWho] = useState(written.who)
  const [verdict, setVerdict] = useState(written.verdict)
  const [on, setOn] = useState<"on" | "off">("on")

  const day = changeDay(
    picked,
    n.who.find((w) => w.id === who),
    verdict
  )
  const answer = decide(n.rules, day, on === "on" ? "team" : "rules")
  const [first, ...rest] = answer.cards
  const takenBack = picked.taken_back[0]?.day ?? null
  const several = answer.cards.filter((c) => c.status === "counts").length > 1

  return (
    <div className="mt-6 grid gap-x-14 gap-y-8 lg:grid-cols-2">
      <div>
        <OnFile
          n={n}
          card={day.cards[0]}
          yours={who !== written.who}
          sceptic={
            verdict === written.verdict ? picked.reviews[0]?.reason : undefined
          }
        />
        {others.map((card) => (
          <OnFile key={card.id} n={n} card={card} />
        ))}
      </div>
      <div>
        <div className="space-y-5">
          <Pick
            label="Who reports it?"
            value={who}
            options={n.who}
            onPick={setWho}
            className="grid-cols-2"
          />
          <Pick
            label="What does the sceptic say?"
            value={verdict ?? "none"}
            options={ANSWERS}
            onPick={(v) => setVerdict(v === "none" ? null : v)}
            className="grid-cols-2"
          />
        </div>
        <div role="status" className="mt-6 border-t border-border pt-5">
          <dl className="grid grid-cols-[6.5rem_1fr] gap-x-4 gap-y-1">
            <dt className="text-muted-foreground">Trust</dt>
            <dd className="font-bold">{trustName(n, first.trust)}</dd>
            <dt className="text-muted-foreground">Action</dt>
            <dd className="font-bold">{actionName(n, answer.action)}</dd>
          </dl>
          <p className="mt-3 min-h-33 max-w-[42rem] sm:min-h-26">
            {on === "off"
              ? "The stop switch is on, so no card counts."
              : whySentence(n, first, verdict, takenBack)}
            {on === "on" &&
              rest.map(
                (card, i) =>
                  ` The other card, ${typeName(n, others[i].type).toLowerCase()}, says: ${actionName(n, card.action).toLowerCase()}.${several ? " Two cards never add up. The most careful one wins." : ""}`
              )}{" "}
            <strong>{resultSentence(picked, answer, on === "on")}</strong>
          </p>
        </div>
        <Position picked={picked} after={answer.after} />
        <div className="mt-6">
          <Pick
            label="The news desk"
            value={on}
            options={SWITCH}
            onPick={setOn}
            className="grid-cols-2"
          />
        </div>
      </div>
    </div>
  )
}

/** The card as the desk wrote it. */
function OnFile({
  n,
  card,
  yours = false,
  sceptic,
}: {
  n: NewsData
  card: Card
  yours?: boolean
  sceptic?: string
}) {
  const facts: [string, ReactNode][] = [
    ["Currency", currencyName(card.currency)],
    ["Written on", date(card.day)],
    ...(card.event_day
      ? [["Decision on", date(card.event_day)] as [string, ReactNode]]
      : []),
    ["Runs out on", date(card.expires)],
    [
      "Reported by",
      <>
        {card.sources.map((source) => (
          <span key={source.name} className="block">
            {source.name}
            {source.kind === "paper" && `, ${source.owner}`} (
            {date(source.published)})
          </span>
        ))}
        {yours && <span className="font-bold text-pen">Your pick</span>}
      </>,
    ],
    ["Wrong if", card.would_prove_wrong],
    ...(sceptic ? [["The sceptic", sceptic] as [string, ReactNode]] : []),
  ]
  return (
    <div className="mt-8 border-t border-border pt-5 first:mt-0">
      <p className="text-base leading-6 text-muted-foreground">
        Made-up card: {typeName(n, card.type)}
      </p>
      <p className="mt-1 text-lg leading-snug font-bold">{card.summary}</p>
      <dl className="mt-3 grid grid-cols-[6.5rem_1fr] gap-x-4 gap-y-1.5 text-base leading-6">
        {facts.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function Position({ picked, after }: { picked: Case; after: number }) {
  const rows = [
    { name: "Before the news", size: picked.before },
    { name: "Plain rules want", size: picked.wanted },
    { name: "After the news", size: after, result: true },
  ]
  const most = Math.max(...rows.map((r) => Math.abs(r.size)))
  return (
    <div className="mt-5">
      <h4 className="text-base leading-6">
        An example position in the {currencyName(picked.currency)}
      </h4>
      <ul className="mt-2 space-y-1.5">
        {rows.map(({ name, size, result }) => (
          <li
            key={name}
            className={cn(
              "grid grid-cols-[7.25rem_1fr_5.5rem] items-center gap-x-3 text-base",
              result && "font-bold"
            )}
          >
            <span>{name}</span>
            <span aria-hidden="true" className="h-3 bg-raised">
              <span
                className={cn(
                  "block h-full transition-[width] duration-200 motion-reduce:transition-none",
                  !result ? "bg-noview" : size > 0 ? "bg-for" : "bg-against"
                )}
                style={{ width: `${(100 * Math.abs(size)) / most}%` }}
              />
            </span>
            <span className="flex items-center justify-end gap-1.5 whitespace-nowrap">
              <VoteShape
                value={size}
                className={cn("size-3", actionColour(size))}
              />
              {sizeWords(size)}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm leading-5 text-muted-foreground">
        Shares of the balance. We made up these sizes too.
      </p>
    </div>
  )
}

// --------------------------------------------------------- the whole table

function Playbook({ n }: { n: NewsData }) {
  const { rules } = n
  return (
    <Part title="The playbook has only these answers">
      <p className="max-w-[42rem]">
        The type of event and the trust pick one action. The code works out the
        trust from who owns the sources. Two papers with one owner count as one
        voice. A card that names its own trust is refused.
      </p>
      <Table className="mt-4 max-w-3xl table-fixed">
        <caption className="sr-only">
          The action for each type of event and each level of trust
        </caption>
        <TableHeader>
          <TableRow className="border-foreground/40">
            <TableHead className="w-22 pr-1 pl-0 sm:w-64">Event</TableHead>
            {rules.trust.map((level) => (
              <TableHead
                key={level.id}
                className="px-1 leading-tight whitespace-normal sm:px-3"
              >
                {level.name}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rules.types.map((type) => (
            <TableRow key={type.id}>
              <TableHead
                scope="row"
                className="py-2 pr-1 pl-0 align-top text-sm leading-5 whitespace-normal sm:text-base"
              >
                {type.name}
              </TableHead>
              {rules.trust.map((level) => {
                const action = rules.playbook[type.id][level.id]
                return (
                  <TableCell
                    key={level.id}
                    className={cn(
                      "px-1 py-2 text-sm leading-5 sm:px-3 sm:text-base",
                      action === "nothing"
                        ? "text-muted-foreground"
                        : action === "half" && "font-bold"
                    )}
                  >
                    {actionName(n, action)}
                  </TableCell>
                )
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="mt-5 max-w-[42rem]">{triedSentence(n)}</p>
      <Fold title="The limits on every card">
        <ul className="mt-3 max-w-[42rem] list-disc space-y-2 pl-6">
          <li>
            The sceptic can only make an action weaker. Many cards at once never
            cut more than one card can. The rules can always close a position.
          </li>
          <li>
            Every card has an end day. A market shock counts for at most{" "}
            {plural(
              rules.types.find((t) => t.id === "market_shock")?.max_days ?? 0,
              "day"
            )}
            . A source may be at most {plural(rules.source_age, "day")} older
            than its card, except for a planned decision.
          </li>
          <li>
            A card that gives orders is refused. The word list behind this can
            miss a clever writer. That gains nothing, because no decision uses
            the text or the direction on a card.
          </li>
          <li>
            The code knows who owns a source. It does not know if the source is
            right.
          </li>
        </ul>
      </Fold>
    </Part>
  )
}

// ----------------------------------------------------- four desks side by side

function Desks({ n }: { n: NewsData }) {
  return (
    <Part title="Would news have made money? We do not know">
      <p className="max-w-[42rem]">
        Made-up cards can only give made-up profits, so we show none. A fair
        test would run four desks side by side, on real cards that were locked
        before anyone knew what came next. Here are the sizes that each desk
        would hold on our made-up days.
      </p>
      <Fold title="The size on each desk">
        <Table className="mt-4 max-w-3xl table-fixed">
          <caption className="sr-only">
            The position after the news on four desks, as a share of the balance
          </caption>
          <TableHeader>
            <TableRow className="border-foreground/40">
              <TableHead className="w-22 pr-1 pl-0 sm:w-64">Card</TableHead>
              {n.rules.desks.map((desk) => (
                <TableHead
                  key={desk.id}
                  className="px-1 text-right leading-tight whitespace-normal sm:px-3"
                >
                  {desk.name}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {n.cases.map((c) => (
              <TableRow key={c.id}>
                <TableHead
                  scope="row"
                  className="py-2 pr-1 pl-0 align-middle text-sm leading-5 whitespace-normal sm:text-base"
                >
                  {c.name}
                </TableHead>
                {n.rules.desks.map((desk) => (
                  <TableCell
                    key={desk.id}
                    className={cn(
                      "px-1 py-2 text-right align-middle font-mono sm:px-3",
                      c.desks[desk.id] === c.wanted
                        ? "text-muted-foreground"
                        : "font-bold"
                    )}
                  >
                    {signedPercent(c.desks[desk.id], 0)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="mt-2 max-w-[42rem] text-base leading-6 text-muted-foreground">
          A plus is a buy and a minus is a sell. Bold means that the news
          changed the size.
        </p>
      </Fold>
      <p className="mt-4 max-w-[42rem]">
        For real numbers, see what happened around real rate changes in{" "}
        <a href="#calendar">Seasons and rate news</a>.
      </p>
    </Part>
  )
}

// ------------------------------------------------------------- the diary

const VERSIONS: { id: Version; name: string }[] = [
  { id: "written", name: "As written" },
  { id: "changed", name: "Change one old card" },
  { id: "rebuilt", name: "Change it and rebuild everything" },
]

interface Checked {
  version: Version
  rows: Row[]
  found: Found
}

function Diary({ n }: { n: NewsData }) {
  const { diary } = n
  // The file holds the answer for the diary as it was written. The browser works out the others.
  const [shown, setShown] = useState<Checked>({
    version: "written",
    rows: diary.rows,
    found: diary.checks.written,
  })
  const [picked, setPicked] = useState<Version>("written")
  const [problem, setProblem] = useState(false)
  const latest = useRef<Version>("written")

  async function pick(version: Version) {
    if (!canCheck()) return setProblem(true)
    setPicked(version)
    latest.current = version
    const rows = await forge(diary, version)
    const found = await checkDiary(rows, diary.kept)
    if (latest.current === version) setShown({ version, rows, found })
  }

  const [answer, why] = diaryWords(diary, shown.version, shown.found)
  return (
    <Part title="The diary: can we quietly change an old card?">
      <p className="max-w-[42rem]">
        Every card gets a row, also the refused ones. Each row has a
        fingerprint: a short code worked out from the row and from the
        fingerprint before it.
      </p>
      <div className="mt-4">
        <Pick
          label="What does the cheat do?"
          value={picked}
          options={VERSIONS}
          onPick={pick}
          className="grid-cols-1"
        />
      </div>
      <div role="status" className="mt-4 min-h-42 max-w-[42rem] sm:min-h-28">
        {problem ? (
          <p>
            <strong>Your browser cannot work out fingerprints here.</strong> It
            does this only on a page whose address starts with https, or on your
            own computer (localhost). The table shows the diary as it was
            written. Nothing was checked.
          </p>
        ) : (
          <p>
            <strong>{answer}</strong> {why}
          </p>
        )}
      </div>
      <Kept diary={diary} shown={shown} />
      <Rows n={n} shown={shown} />
      <ul className="mt-5 max-w-[42rem] list-disc space-y-2 pl-6">
        <li>
          <strong>A chain like this is no proof by itself.</strong> In our own
          test, someone who held the whole file forged one in {diary.forged_in}{" "}
          seconds. So this project does not use one as proof of its results.
        </li>
        <li>
          It helps only when somebody else kept the last fingerprint before the
          change. This page holds both, so here it only shows the idea.
        </li>
        <li>
          Even a diary that nobody changed does not show that a card was true.
        </li>
      </ul>
      <p className="mt-4 max-w-[42rem] text-base leading-6 text-muted-foreground">
        {n.label}
      </p>
    </Part>
  )
}

function Kept({ diary, shown }: { diary: DiaryData; shown: Checked }) {
  const same = shown.found.matches_kept
  return (
    <dl className="grid max-w-md grid-cols-[1fr_auto_1.25rem] items-center gap-x-3 gap-y-1 border-y border-border py-3 text-base">
      <dt>Last fingerprint in the diary</dt>
      <dd className="font-mono">{shortLink(shown.found.last)}</dd>
      <dd>
        <PassMark passed={same} />
        <span className="sr-only">{same ? "The same" : "Not the same"}</span>
      </dd>
      <dt>The one kept by somebody else</dt>
      <dd className="font-mono">{shortLink(diary.kept)}</dd>
    </dl>
  )
}

function Rows({ n, shown }: { n: NewsData; shown: Checked }) {
  const { diary } = n
  const { broken } = shown.found
  const changed = shown.version !== "written"
  return (
    <Table className="mt-4 max-w-3xl table-fixed">
      <caption className="sr-only">The rows of the diary</caption>
      <TableHeader>
        <TableRow className="border-foreground/40">
          <TableHead className="w-8 pr-1 pl-0">Row</TableHead>
          <TableHead className="px-2">What it holds</TableHead>
          <TableHead className="w-24 px-0 text-right sm:w-64">
            Fingerprint
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {shown.rows.map((row, i) => {
          const fits = broken === null || row.n < broken
          const edited = changed && row.n === diary.edit.row
          return (
            <TableRow key={row.n}>
              <TableCell className="py-2 pr-1 pl-0 font-mono">
                {row.n}
              </TableCell>
              <TableCell className="px-2 py-2 leading-5">
                {rowWords(n, row)}
                {row.status === "refused" && (
                  <span className="block text-sm break-words text-muted-foreground">
                    Refused. {row.reason}.
                  </span>
                )}
                {edited && (
                  <span className="block text-sm font-bold text-pen">
                    Changed: "{diary.edit.after}"
                  </span>
                )}
              </TableCell>
              <TableCell className="px-0 py-2">
                <span className="flex flex-col items-end sm:flex-row-reverse sm:gap-4">
                  <span
                    className={cn(
                      "font-mono",
                      row.link !== diary.rows[i].link && "font-bold"
                    )}
                  >
                    {shortLink(row.link)}
                  </span>
                  <span
                    className={cn(
                      "text-sm",
                      row.n === broken
                        ? "font-bold text-against"
                        : "text-muted-foreground"
                    )}
                  >
                    {fits
                      ? row.link === diary.rows[i].link
                        ? "Fits"
                        : "New, fits"
                      : row.n === broken
                        ? "Does not fit"
                        : "Not reached"}
                  </span>
                </span>
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
