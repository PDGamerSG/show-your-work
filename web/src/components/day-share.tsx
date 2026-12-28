import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Await } from "@/components/states"
import { load } from "@/lib/data"
import { tradesCsv } from "@/lib/trades"
import type { Period } from "@/lib/types"
import { useData } from "@/lib/use-data"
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
  const data = useData(`trades/${period}`, () => load.trades(period))
  return (
    <Await from={data} what="the trades" height={44}>
      {(trades) => (
        <a
          className="inline-flex min-h-11 items-center text-base"
          href={
            "data:text/csv;charset=utf-8," +
            encodeURIComponent(tradesCsv(trades))
          }
          download={`trades-${period === "development" ? "practice" : "final-test"}.csv`}
        >
          Download the trades (CSV)
        </a>
      )}
    </Await>
  )
}
