import { useState } from "react"
import { currentMode } from "@/exchange/lib/modes"

// The live exchange has a picture for every coin it lists. A letter stands in if one does not load.
const iconUrl = (asset: string) =>
  `https://backpack.exchange/coins/${asset.toLowerCase()}.png`

/** Currencies need no picture, so the dummy half asks nobody for one. */
const SIGNS: Record<string, string> = {
  USD: "$",
  EUR: "€",
  JPY: "¥",
  GBP: "£",
  CHF: "Fr",
  AUD: "A$",
  NZD: "N$",
  CAD: "C$",
  SEK: "kr",
  NOK: "kr",
}

export function CoinLogo({
  asset,
  className,
}: {
  asset: string
  className?: string
}) {
  const [failedAsset, setFailedAsset] = useState<string>()

  if (failedAsset === asset || currentMode() === "dummy") {
    return (
      <span
        aria-hidden="true"
        className={`flex items-center justify-center rounded-full border border-border bg-muted text-[0.6875rem] font-semibold text-muted-foreground ${className ?? ""}`}
      >
        {SIGNS[asset] ?? asset.slice(0, 1).toUpperCase()}
      </span>
    )
  }
  return (
    <img
      alt=""
      src={iconUrl(asset)}
      width={36}
      height={36}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      className={`rounded-full ${className ?? ""}`}
      onError={() => setFailedAsset(asset)}
    />
  )
}
