import { useRef, type PointerEvent } from "react"
import { Slider as SliderPrimitive } from "@base-ui/react/slider"
import { cn } from "cn"

type Change = NonNullable<SliderPrimitive.Root.Props<number>["onValueChange"]>

const SIDEWAYS_PX = 6

/**
 * A finger that lands on a slider may only want to scroll the page. So a touch changes nothing
 * until it moves sideways, or lifts again in the same place, which is a tap on the track.
 */
function useTouchGuard(change: Change | undefined) {
  const touch = useRef<{
    x: number
    y: number
    /** The last change that is on hold. */
    held: Parameters<Change> | null
    state: "waiting" | "sliding" | "scrolling"
  } | null>(null)

  return {
    allowed: () => touch.current === null || touch.current.state === "sliding",
    onValueChange: (...args: Parameters<Change>) => {
      const now = touch.current
      if (now === null || now.state === "sliding") change?.(...args)
      else if (now.state === "waiting") now.held = args
    },
    handlers: {
      onPointerDownCapture: (event: PointerEvent) => {
        touch.current =
          event.pointerType === "touch"
            ? {
                x: event.clientX,
                y: event.clientY,
                held: null,
                state: "waiting",
              }
            : null
      },
      onPointerMoveCapture: (event: PointerEvent) => {
        const now = touch.current
        if (now?.state !== "waiting") return
        const across = Math.abs(event.clientX - now.x)
        if (across > SIDEWAYS_PX && across > Math.abs(event.clientY - now.y))
          now.state = "sliding"
      },
      onPointerUpCapture: () => {
        const now = touch.current
        if (now?.state !== "waiting") return
        now.state = "sliding"
        if (now.held) change?.(...now.held)
      },
      // The browser took the finger over to scroll.
      onPointerCancelCapture: () => {
        if (touch.current) touch.current.state = "scrolling"
      },
      // The arrow keys come after a touch on some devices.
      onKeyDownCapture: () => {
        touch.current = null
      },
    },
  }
}

/** One thumb. Its centre sits exactly on the value, so it can line up with a chart above it. */
function Slider({
  className,
  label,
  valueText,
  onValueChange,
  onValueCommitted,
  ...props
}: SliderPrimitive.Root.Props<number> & {
  label: string
  /** What a screen reader says in place of the bare number. */
  valueText: string
}) {
  const {
    allowed,
    handlers,
    onValueChange: guarded,
  } = useTouchGuard(onValueChange)
  return (
    <SliderPrimitive.Root
      className={cn("w-full", className)}
      data-slot="slider"
      thumbAlignment="center"
      onValueChange={guarded}
      onValueCommitted={(...args) => {
        if (allowed()) onValueCommitted?.(...args)
      }}
      {...handlers}
      {...props}
    >
      <SliderPrimitive.Control className="relative flex h-11 w-full cursor-pointer touch-pan-y items-center select-none">
        <SliderPrimitive.Track
          data-slot="slider-track"
          className="relative h-0.5 w-full grow bg-noview select-none"
        >
          <SliderPrimitive.Thumb
            data-slot="slider-thumb"
            getAriaLabel={() => label}
            getAriaValueText={() => valueText}
            className="block size-6 shrink-0 rounded-full border-5 border-background bg-primary ring-2 ring-primary transition-[scale] duration-150 select-none hover:scale-115 active:scale-105 has-focus-visible:ring-ring motion-reduce:transition-none"
          />
        </SliderPrimitive.Track>
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  )
}

export { Slider }
