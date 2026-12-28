import { useState } from "react"
import { PassMark } from "@/components/marks"
import { Part } from "@/components/section"
import { Await } from "@/components/states"
import { Button } from "@/components/ui/button"
import { load } from "@/lib/data"
import { count, date, plural } from "@/lib/format"
import {
  canCheck,
  CHANGED_FILE,
  checkFiles,
  type Checked,
  type DigitChange,
} from "@/lib/receipt"
import type { Receipt as ReceiptData } from "@/lib/types"
import { useData } from "@/lib/use-data"

export function Receipt() {
  const data = useData("receipt", load.receipt)
  return (
    <Part title="Check our receipt yourself">
      <Await from={data} what="the receipt" height={420}>
        {(receipt) => (
          <>
            <About receipt={receipt} />
            <Check receipt={receipt} />
            <Limits receipt={receipt} />
          </>
        )}
      </Await>
    </Part>
  )
}

/** "2026-12-27T19:24:47+00:00" -> ["2026-12-28", "00:54"]. The page gives every time in India time. */
function inIndia(time: string): [day: string, clock: string] {
  const shifted = new Date(Date.parse(time) + 5.5 * 3_600_000).toISOString()
  return [shifted.slice(0, 10), shifted.slice(11, 16)]
}

function About({ receipt }: { receipt: ReceiptData }) {
  const [day, start] = inIndia(receipt.started)
  const [, finish] = inIndia(receipt.finished)
  return (
    <div className="max-w-[42rem] space-y-3">
      <p>
        The final test ran once, on GitHub's machine. That was on {date(day)},
        from {start} to {finish} India time. The code was frozen before it, at
        version <span className="font-mono">{receipt.commit.slice(0, 7)}</span>.
      </p>
      <p>
        The run wrote a receipt with a fingerprint of every result file. A
        fingerprint is a short code worked out from the whole file. Change one
        digit in the file, and the code changes too.
      </p>
      <p>
        Your browser can work out the fingerprints again. It reads{" "}
        {receipt.files.length} files, about {count(receipt.bytes / 1e6)} MB.
        Zipped for the download, that is less than {receipt.zipped_under_mb} MB.
      </p>
    </div>
  )
}

type State =
  | { step: "idle" }
  | { step: "unable" }
  | { step: "running"; done: number }
  | { step: "done"; result: Checked }

function Check({ receipt }: { receipt: ReceiptData }) {
  const [state, setState] = useState<State>({ step: "idle" })
  const total = receipt.files.length
  const running = state.step === "running"

  async function run(changeOne: boolean) {
    if (!canCheck()) return setState({ step: "unable" })
    setState({ step: "running", done: 0 })
    const result = await checkFiles(receipt.files, changeOne, (done) =>
      setState({ step: "running", done })
    )
    setState({ step: "done", result })
  }

  // A button that is waiting keeps the focus, so a keyboard user does not lose the place.
  const waiting = {
    disabled: running,
    focusableWhenDisabled: true,
    className: "h-auto whitespace-normal aria-disabled:opacity-50",
  }
  return (
    <>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button {...waiting} onClick={() => run(false)}>
          Check the files
        </Button>
        <Button {...waiting} variant="outline" onClick={() => run(true)}>
          Change one digit and check again
        </Button>
      </div>
      <div role="status" className="mt-5 max-w-[42rem]">
        {state.step === "unable" && (
          <p>
            <strong>Your browser cannot check the files here.</strong> It works
            out fingerprints only on a page whose address starts with https, or
            on your own computer (localhost). Nothing was checked.
          </p>
        )}
        {state.step === "running" && (
          <p>
            <Big>
              {state.done} of {total}
            </Big>{" "}
            files checked
          </p>
        )}
        {state.step === "done" && (
          <Outcome result={state.result} total={total} />
        )}
      </div>
    </>
  )
}

const Big = ({ children }: { children: React.ReactNode }) => (
  <span className="font-heading text-3xl leading-tight font-bold">
    {children}
  </span>
)

function Outcome({ result, total }: { result: Checked; total: number }) {
  const { matched, different, failed, change } = result
  return (
    <div className="space-y-4 border-y border-foreground/30 py-5">
      {change && <Changed change={change} />}
      <p className="flex items-start gap-2">
        <PassMark
          passed={different.length ? false : failed.length ? null : true}
          className="mt-1"
        />
        <strong>
          {different.length
            ? `${plural(different.length, "file")} of ${total} ${different.length === 1 ? "does" : "do"} not match the receipt`
            : failed.length
              ? `We could not finish: ${matched} of ${total} files match so far`
              : `All ${total} files match the receipt`}
        </strong>
      </p>
      {different.length > 0 && (
        <ul className="space-y-3">
          {different.map((file) => (
            <li key={file.path}>
              <span className="font-mono break-words">{file.path}</span>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 text-base">
                <dt>In the receipt</dt>
                <dd className="font-mono">{short(file.sha256)}</dd>
                <dt>Worked out now</dt>
                <dd className="font-mono">{short(file.found)}</dd>
              </dl>
            </li>
          ))}
        </ul>
      )}
      {failed.length > 0 && (
        <p className="break-words">
          {plural(failed.length, "file")} did not download, so we cannot say if{" "}
          {failed.length === 1 ? "it matches" : "they match"}:{" "}
          {failed.join(", ")}. Check your connection, then press the button
          again.
        </p>
      )}
    </div>
  )
}

const short = (sha: string) => `${sha.slice(0, 12)}…`

function Changed({ change }: { change: DigitChange }) {
  const rows = [
    ["Before", change.before],
    ["After", change.after],
  ]
  return (
    <div>
      <p>
        We changed one digit of the total return in{" "}
        <span className="font-mono">{CHANGED_FILE}</span>. This was only in your
        browser's copy. The real file is as it was.
      </p>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4">
        {rows.map(([name, digit]) => (
          <div key={name} className="contents">
            <dt>{name}</dt>
            <dd className="font-mono">
              {change.start}
              <strong className="underline decoration-2 underline-offset-4">
                {digit}
              </strong>
              {change.end}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function Limits({ receipt }: { receipt: ReceiptData }) {
  return (
    <div className="mt-6 max-w-[42rem]">
      <h4 className="text-xl">What a match shows, and what it does not</h4>
      <ul className="mt-2 list-disc space-y-2 pl-6">
        <li>
          It shows that nobody changed these files since the run, as long as the
          receipt is the real one.
        </li>
        <li>
          We host both the files and the receipt, so we could replace both. So
          compare{" "}
          <a href={`${import.meta.env.BASE_URL}data/receipt.json`}>
            our receipt
          </a>{" "}
          with <a href={receipt.run_url}>the run on GitHub</a>. Its log prints
          the same fingerprints. GitHub keeps that log for a time. We could
          delete it, but we cannot change it. You may need to sign in to GitHub
          to read it.
        </li>
        <li>
          It does not show that the test was fair, or that nobody saw the data
          earlier.
        </li>
        <li>
          The receipt also lists {receipt.not_served.join(", ")}. This page does
          not serve it, so your browser cannot check it.
        </li>
      </ul>
      <p className="mt-4 text-base leading-6 text-muted-foreground">
        {receipt.label} To write our copy of the receipt again:{" "}
        <code>uv run afterwards receipt</code>
      </p>
    </div>
  )
}
