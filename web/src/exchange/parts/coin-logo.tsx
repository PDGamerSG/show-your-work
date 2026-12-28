import { useState } from "react"

// The exchange has a picture for every coin it lists. A letter stands in if one does not load.
const iconUrl = (asset: string) =>
  `https://backpack.exchange/coins/${asset.toLowerCase()}.png`

export function CoinLogo({
  asset,
  className,
}: {
  asset: string
  className?: string
}) {
  const [failedAsset, setFailedAsset] = useState<string>()

  if (failedAsset === asset) {
    return (
      <div
        className={`flex items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground uppercase ${className ?? ""}`}
      >
        {asset.slice(0, 1)}
      </div>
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
