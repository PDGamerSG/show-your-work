import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Failed } from "@/components/states"
import { load } from "@/lib/data"
import { tradesCsv } from "@/lib/trades"
import type { Period } from "@/lib/types"
import { dayHash, type Selection } from "@/lib/use-day-link"

export function ShareDay({
  period,
  choice,
  choose,
}: {
  period: Period
  choice: Selection
  choose: (choice: Selection) => void
}) {
  const [status, setStatus] = useState("")
  const link = new URL(dayHash(period, choice), location.href).href

  async function copy() {
    choose(choice)
    try {
      await navigator.clipboard.writeText(link)
      setStatus("Link copied.")
    } catch {
      setStatus("Select and copy this link.")
    }
  }

  return (
    <>
      <Button variant="outline" onClick={copy}>
        Copy link
      </Button>
      <span role="status" className="text-base">
        {status}
      </span>
      {status.startsWith("Select") && (
        <Input
          aria-label="Link to this day"
          readOnly
          value={link}
          onFocus={(event) => event.target.select()}
        />
      )}
    </>
  )
}

export function DownloadTrades({ period }: { period: Period }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Error>()

  async function download() {
    if (busy) return
    setBusy(true)
    setError(undefined)
    try {
      const [trades, entries] = await Promise.all([
        load.trades(period),
        load.entries(period),
      ])
      const link = document.createElement("a")
      link.download = `trades-${period === "development" ? "practice" : "final-test"}.csv`
      link.href =
        "data:text/csv;charset=utf-8," +
        encodeURIComponent(tradesCsv(trades, entries))
      link.click()
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error(String(cause)))
    } finally {
      setBusy(false)
    }
  }

  if (error) return <Failed error={error} retry={download} />
  return (
    <Button
      variant="link"
      className="px-0 underline"
      aria-busy={busy}
      aria-disabled={busy}
      onClick={download}
    >
      {busy ? "Preparing the trades…" : "Download the trades (CSV)"}
    </Button>
  )
}
