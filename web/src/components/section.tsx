import {
  useContext,
  useEffect,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react"
import { Button } from "@/components/ui/button"
import { FOLDED, placeIn } from "@/lib/chapters"
import { FoldableContext } from "@/lib/foldable"
import { cn } from "@/lib/utils"

/** Open at once, unless this is a side story that nobody has asked for yet. */
function useOpen(id: string): [open: boolean, show: () => void] {
  const foldable = useContext(FoldableContext) && FOLDED.includes(id)
  const [open, setOpen] = useState(
    () => !foldable || placeIn(window.location.hash) === id
  )
  useEffect(() => {
    const follow = () => {
      if (placeIn(window.location.hash) === id) setOpen(true)
    }
    window.addEventListener("hashchange", follow)
    return () => window.removeEventListener("hashchange", follow)
  }, [id])
  return [open, () => setOpen(true)]
}

/** One panel. Its facts sit beside the title, or below everything on a phone. */
export function Section({
  id,
  title,
  beforeTitle,
  intro,
  notes = [],
  first = false,
  lines = [1, 1],
  children,
}: {
  id: string
  title: string
  beforeTitle?: ReactNode
  intro?: ReactNode
  notes?: [label: string, value: ReactNode][]
  /** The opening section: no notes on a small screen, so the exercise shows sooner. */
  first?: boolean
  /** Lines to keep for a title that is worked out from data, so nothing below it jumps. */
  lines?: [phone: number, wide: number]
  children: ReactNode
}) {
  const [open, show] = useOpen(id)
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="panel mt-4 flex scroll-mt-4 flex-col px-4 py-8 sm:px-8 sm:py-10 lg:mt-5 lg:px-12 lg:py-12 xl:grid xl:grid-cols-[minmax(0,1fr)_auto] xl:gap-x-12"
    >
      <div className="max-w-[44rem] min-w-0">
        {beforeTitle}
        <h2
          id={`${id}-title`}
          tabIndex={-1}
          style={{ "--phone": lines[0], "--wide": lines[1] } as CSSProperties}
          className="min-h-[calc(var(--phone)*1.18em)] text-2xl leading-[1.18] outline-none sm:min-h-[calc(var(--wide)*1.18em)] sm:text-[2rem]"
        >
          {title}
        </h2>
        {intro && (
          <div className="mt-3 max-w-[42rem] text-muted-foreground [&_button]:text-foreground [&_strong]:text-foreground">
            {intro}
          </div>
        )}
      </div>
      {open && notes.length > 0 && (
        <dl
          className={cn(
            "flex flex-wrap gap-x-7 gap-y-2 text-sm leading-5 max-xl:order-last max-xl:mt-8 max-xl:border-t max-xl:border-border max-xl:pt-4 xl:max-w-[26rem] xl:justify-end xl:pt-1.5",
            first && "max-xl:hidden"
          )}
        >
          {notes.map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div
        className={cn("mt-7 min-w-0 xl:col-span-2", first && "mt-5 sm:mt-7")}
      >
        {open ? (
          children
        ) : (
          <Button variant="outline" onClick={show}>
            Open this part
          </Button>
        )}
      </div>
    </section>
  )
}

export function Part({
  title,
  children,
  className,
}: {
  title: string
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "mt-10 border-t border-border pt-8 first:mt-0 first:border-t-0 first:pt-0",
        className
      )}
    >
      <h3 className="text-xl leading-tight">{title}</h3>
      <div className="mt-3">{children}</div>
    </div>
  )
}
