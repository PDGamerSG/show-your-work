import { useEffect, useRef, useState } from "react"
import { useReducedMotion } from "motion/react"
import { load } from "@/lib/data"
import { trailsOf } from "@/lib/trails"
import { useData } from "@/lib/use-data"
import type { Period } from "@/lib/types"

/** The picture behind the headline. Every line is a saved curve: five are real, the rest are fakes. */
export function Trails({ period }: { period: Period }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const still = useReducedMotion() ?? false
  const data = useData(`trails/${period}`, () =>
    load.lineup(period).then((lineups) => trailsOf(lineups))
  )
  const trails = data.status === "ready" ? data.data : null
  // A graphics card may drop a picture, for example after sleep. Then draw it on a new canvas.
  const [lost, setLost] = useState(0)

  useEffect(() => {
    const here = canvas.current
    if (!here || !trails?.length) return
    let stop = () => {}
    let gone = false
    import("@/components/home/trails-scene")
      .then(({ plainTrails, trailsScene }) => {
        if (gone) return
        const scene =
          trailsScene(here, trails, still) ?? plainTrails(here, trails)
        if (!scene) return
        const fit = () => {
          const { clientWidth: width, clientHeight: height } = here
          if (!width || !height) return
          const phone = width < 640
          scene.fit({
            width,
            height,
            from: phone
              ? [-width * 0.04, height * 0.6]
              : [width * 0.3, height * 0.62],
            scale: height * (phone ? 3.4 : 2.5),
            glow: phone ? 13 : 21,
          })
        }
        const size = new ResizeObserver(fit)
        const seen = new IntersectionObserver(([e]) =>
          scene.watch(e.isIntersecting)
        )
        size.observe(here)
        seen.observe(here)
        fit()
        stop = () => {
          size.disconnect()
          seen.disconnect()
          scene.stop()
        }
      })
      // The headline says everything. The picture may be missing.
      .catch(() => {})
    const again = () => setLost((n) => n + 1)
    here.addEventListener("webglcontextlost", again)
    return () => {
      here.removeEventListener("webglcontextlost", again)
      gone = true
      stop()
    }
  }, [trails, still, lost])

  return (
    <canvas
      key={lost}
      ref={canvas}
      aria-hidden="true"
      className="size-full print:hidden"
    />
  )
}
