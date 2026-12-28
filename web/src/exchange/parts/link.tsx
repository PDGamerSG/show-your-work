import type { ComponentProps } from "react"
import { addressOf } from "@/exchange/lib/modes"

/** The address after # says which screen is open, so any screen can be shared as a link. */
export function Link({
  href,
  ...props
}: ComponentProps<"a"> & { href: string }) {
  return <a href={addressOf(href)} data-slot="link" {...props} />
}
