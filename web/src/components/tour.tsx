import { useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { STOPS } from "@/lib/tour"

export function Tour({
  step,
  visit,
  close,
}: {
  step: number
  visit: (step: number) => void
  close: () => void
}) {
  const bar = useRef<HTMLElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const end = useRef<HTMLButtonElement>(null)
  const last = step === STOPS.length - 1
  const stop = STOPS[step]

  function finish() {
    if (bar.current?.contains(document.activeElement)) {
      const target =
        document.getElementById(stop.target) ??
        document.getElementById(stop.id + "-title")
      target?.focus({ preventScroll: true })
    }
    close()
  }

  useEffect(() => {
    const element = bar.current!
    const root = document.documentElement
    // Leave room for the whole bar when tabbing, even when the text wraps.
    const measure = () =>
      root.style.setProperty("--tour-height", element.offsetHeight + "px")
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    measure()
    return () => {
      observer.disconnect()
      root.style.removeProperty("--tour-height")
    }
  }, [])

  useEffect(() => {
    if (
      !bar.current?.contains(document.activeElement) ||
      document.activeElement?.matches(":disabled")
    ) {
      const button = last ? end : next
      button.current?.focus({ preventScroll: true })
    }
  }, [step, last])

  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish()
    }
    window.addEventListener("keydown", escape)
    return () => window.removeEventListener("keydown", escape)
  })

  return (
    <nav
      ref={bar}
      aria-label="One-minute tour"
      className="fixed right-0 bottom-0 left-(--side) z-20 border-t border-input bg-raised pb-[env(safe-area-inset-bottom)] print:hidden"
    >
      <div className="mx-auto flex max-w-[78rem] flex-col gap-1 px-4 py-2 text-base leading-snug sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6">
        <p
          role="status"
          aria-atomic="true"
          id="tour-step"
          className="flex gap-3"
        >
          <strong className="shrink-0 font-heading">
            {step + 1} of {STOPS.length}
          </strong>{" "}
          <span>{stop.note}</span>
        </p>
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            disabled={step === 0}
            onClick={() => visit(step - 1)}
          >
            Back
          </Button>
          {!last && (
            <Button
              ref={next}
              aria-describedby="tour-step"
              onClick={() => visit(step + 1)}
            >
              Next
            </Button>
          )}
          <Button
            ref={end}
            variant={last ? "default" : "ghost"}
            aria-describedby={last ? "tour-step" : undefined}
            onClick={finish}
          >
            {last ? "Finish" : "Close"}
          </Button>
        </div>
      </div>
    </nav>
  )
}
