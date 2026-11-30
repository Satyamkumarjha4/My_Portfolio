import { useEffect, useState } from "react"

// Which of the elements with these ids is the one being read: the first one, in the order
// given, that sits in the "reading band" near the top of the viewport. When none is in the
// band (a gap between sections) the last value is kept, so the highlight never flickers off.
// One IntersectionObserver for all ids; state only changes when the active id changes.
export function useScrollSpy(ids: readonly string[], offset = 96): string | null {
  const [active, setActive] = useState<string | null>(null)
  const key = ids.join("|")

  useEffect(() => {
    const order = key ? key.split("|") : []
    const elements = order.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => el !== null)
    if (elements.length === 0 || typeof IntersectionObserver === "undefined") return

    const inBand = new Set<string>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) inBand.add(entry.target.id)
          else inBand.delete(entry.target.id)
        }
        const first = order.find((id) => inBand.has(id))
        if (first) setActive((prev) => (prev === first ? prev : first))
      },
      // The band runs from just below the fixed header to 45% of the way down the viewport.
      { rootMargin: `-${offset}px 0px -55% 0px`, threshold: 0 },
    )
    elements.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [key, offset])

  return active
}
