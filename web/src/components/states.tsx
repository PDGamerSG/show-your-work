import { Component, type CSSProperties, type ReactNode } from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import type { Loaded } from "@/lib/use-data"

export function Nothing({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{children}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}

export function Failed({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <Alert>
      <AlertTitle>This part could not be loaded</AlertTitle>
      <AlertDescription>
        <p className="break-words">{error.message}</p>
        <Button variant="outline" onClick={retry}>
          Try again
        </Button>
      </AlertDescription>
    </Alert>
  )
}

/** Loading, error and ready, in one place. `height` holds the space so the page does not jump. */
export function Await<T>({
  from,
  what,
  height,
  children,
}: {
  from: Loaded<T>
  what: string
  /** One height, or one for a phone and one for a wider screen. A third is for a desktop. */
  height: number | [phone: number, wide: number, desk?: number]
  children: (data: T) => ReactNode
}) {
  if (from.status === "loading") {
    const [phone, wide, desk = wide] = Array.isArray(height)
      ? height
      : [height, height]
    return (
      <div role="status">
        <span className="sr-only">Loading {what}</span>
        <Skeleton
          className="h-(--phone) w-full sm:h-(--wide) xl:h-(--desk)"
          style={
            {
              "--phone": `${phone}px`,
              "--wide": `${wide}px`,
              "--desk": `${desk}px`,
            } as CSSProperties
          }
        />
      </div>
    )
  }
  if (from.status === "error")
    return <Failed error={from.error} retry={from.retry} />
  return (
    <Contained>
      <Draw>{() => children(from.data)}</Draw>
    </Contained>
  )
}

function Draw({ children }: { children: () => ReactNode }) {
  return <>{children()}</>
}

/** If one part cannot be drawn, say so there and leave the rest of the page alone. */
class Contained extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    return this.state.error ? (
      <Failed error={this.state.error} retry={() => location.reload()} />
    ) : (
      this.props.children
    )
  }
}
