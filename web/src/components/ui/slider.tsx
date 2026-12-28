import { Slider as SliderPrimitive } from "@base-ui/react/slider"
import { cn } from "cn"

/** One thumb. Its centre sits exactly on the value, so it can line up with a chart above it. */
function Slider({
  className,
  label,
  valueText,
  ...props
}: SliderPrimitive.Root.Props<number> & {
  label: string
  /** What a screen reader says in place of the bare number. */
  valueText: string
}) {
  return (
    <SliderPrimitive.Root
      className={cn("w-full", className)}
      data-slot="slider"
      thumbAlignment="center"
      {...props}
    >
      <SliderPrimitive.Control className="relative flex h-11 w-full cursor-pointer touch-none items-center select-none">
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
