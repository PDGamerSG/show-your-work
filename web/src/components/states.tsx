import type { ReactNode } from "react"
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
  height: number
  children: (data: T) => ReactNode
}) {
  if (from.status === "loading") {
    return (
      <div role="status">
        <span className="sr-only">Loading {what}</span>
        <Skeleton className="w-full" style={{ height }} />
      </div>
    )
  }
  if (from.status === "error")
    return <Failed error={from.error} retry={from.retry} />
  return <>{children(from.data)}</>
}
