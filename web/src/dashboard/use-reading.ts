import { useEffect, useState } from "react"
import type { Chapter } from "@/lib/chapters"

/** The section a reader is in: the last one that starts in the upper third of the screen. */
export function useReading(chapter: Chapter | undefined): string | undefined {
  const [reading, setReading] = useState<string>()
  useEffect(() => {
    if (!chapter) return
    let asked = 0
    const look = () => {
      asked = 0
      const line = window.innerHeight / 3
      const passed = chapter.sections.filter(([id]) => {
        const section = document.getElementById(id)
        return section && section.getBoundingClientRect().top <= line
      })
      setReading(passed.at(-1)?.[0])
    }
    const later = () => {
      asked ||= requestAnimationFrame(look)
    }
    later()
    window.addEventListener("scroll", later, { passive: true })
    return () => {
      cancelAnimationFrame(asked)
      window.removeEventListener("scroll", later)
    }
  }, [chapter])
  return reading ?? chapter?.sections[0]?.[0]
}
