import type { ComponentProps } from "react"

/** The address after # says which screen is open, so any screen can be shared as a link. */
export function Link({
  href,
  ...props
}: ComponentProps<"a"> & { href: string }) {
  return <a href={`#${href}`} data-slot="link" {...props} />
}
