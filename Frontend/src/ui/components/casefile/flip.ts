import { useEffect, useLayoutEffect, useRef, type RefObject } from "react"

// The page flip between the sheets of a case file. Transforms and opacity only (Web Animations,
// no library), on copies of the sheets drawn over the real one:
//
//   - forward: the old sheet turns over from its right edge around the left binding (rotateY
//     0 → -180deg), revealing the new sheet, already in place underneath;
//   - back: the new sheet turns back in from the left (-180 → 0deg) over the old one;
//   - a jump over several sheets is one flip, in its direction;
//   - asking for another sheet mid-flip speeds the running flip up to finish quickly, then turns
//     the next one;
//   - for people who ask for less motion: a 150ms crossfade instead.
//
// The real sheet changes at once (the URL, the tab, focus, what a screen reader reads); the copies
// are aria-hidden, inert and ignore the pointer, so they are only something to look at.

export const FLIP_MS = 450
export const FADE_MS = 150
export const PERSPECTIVE = 1800
const FAST = 5

export type FlipDirection = "forward" | "back"

const canAnimate = () => typeof Element !== "undefined" && typeof Element.prototype.animate === "function"
const reducedMotion = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

// A still copy of a sheet as it is on screen now, scroll position included.
interface Still {
  node: HTMLElement
  scroll: number
}
const still = (paper: HTMLElement): Still => {
  const node = paper.cloneNode(true) as HTMLElement
  for (const el of [node, ...node.querySelectorAll<HTMLElement>("[id]")]) el.removeAttribute("id")
  for (const el of node.querySelectorAll("iframe, video")) el.remove()
  node.setAttribute("aria-hidden", "true")
  node.inert = true
  return { node, scroll: paper.querySelector<HTMLElement>("[data-sheet-scroll]")?.scrollTop ?? 0 }
}

const div = (className: string) => {
  const el = document.createElement("div")
  el.className = className
  return el
}

// A page that can turn: the copy on its front, plain paper on its back. Only the leaf's transform
// and its children's opacity move: opacity on the leaf itself would flatten its 3D.
const leaf = (face: Still) => {
  const el = div("flip-leaf")
  face.node.classList.add("flip-face")
  const gloss = div("flip-gloss")
  face.node.append(gloss)
  const back = div("flip-back")
  el.append(face.node, back)
  return { el, gloss, back }
}
const turned = (deg: number) => `perspective(${PERSPECTIVE}px) rotateY(${deg}deg)`

const fast = (a: Animation) => (typeof a.updatePlaybackRate === "function" ? a.updatePlaybackRate(FAST) : (a.playbackRate = FAST))

interface Flip {
  // Put the copies in place (under any flip still running), without moving yet.
  mount: (host: HTMLElement) => void
  start: () => Animation[]
  remove: () => void
}

const turn = (dir: FlipDirection, from: Still, to: Still | null, reduced: boolean): Flip => {
  const pieces: HTMLElement[] = []
  const restoreScroll = (s: Still) => {
    const scroller = s.node.querySelector<HTMLElement>("[data-sheet-scroll]")
    if (scroller) scroller.scrollTop = s.scroll
  }
  let start: () => Animation[]

  if (reduced || !to) {
    // The old sheet fades away over the new one.
    const old = leaf(from)
    pieces.push(old.el)
    start = () => [old.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, easing: "linear", fill: "forwards" })]
  } else if (dir === "forward") {
    const shade = div("flip-shade")
    const page = leaf(from)
    pieces.push(shade, page.el)
    const timing = { duration: FLIP_MS, easing: "ease-in-out", fill: "forwards" } as const
    start = () => [
      page.el.animate([{ transform: turned(0) }, { transform: turned(-180) }], timing),
      // Its back fades as it lands, out past the binding.
      page.back.animate([{ opacity: 1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], timing),
      page.gloss.animate([{ opacity: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 0.6 }], timing),
      // The shadow the lifting page casts on the one beneath, gone as it lands.
      shade.animate([{ opacity: 1 }, { opacity: 0 }], timing),
    ]
  } else {
    const old = leaf(from)
    const shade = div("flip-shade")
    const page = leaf(to)
    // Waiting its turn, it lies face down past the binding, not yet visible.
    page.el.style.transform = turned(-180)
    page.back.style.opacity = "0"
    pieces.push(old.el, shade, page.el)
    const timing = { duration: FLIP_MS, easing: "ease-in-out", fill: "forwards" } as const
    start = () => [
      page.el.animate([{ transform: turned(-180) }, { transform: turned(0) }], timing),
      page.back.animate([{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1 }], timing),
      page.gloss.animate([{ opacity: 0.6 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], timing),
      shade.animate([{ opacity: 0 }, { opacity: 1 }], timing),
    ]
  }

  return {
    mount: (host) => {
      // Under the copies of a flip still running, so it finishes on top of this one.
      host.prepend(...pieces)
      restoreScroll(from)
      if (to) restoreScroll(to)
    },
    start: () => start(),
    remove: () => pieces.forEach((p) => p.remove()),
  }
}

// Flips the sheet shown in `paper` whenever `index` changes. `host` is an empty, aria-hidden layer
// over the paper, with the perspective; the copies go there.
export const useSheetFlip = (index: number, paper: RefObject<HTMLElement | null>, host: RefObject<HTMLElement | null>): void => {
  const committed = useRef(index)
  // The copy of the sheet being left, taken while rendering the next one: the DOM is still the old
  // sheet then. (Rendering again for the same change takes no second copy.)
  const leaving = useRef<{ to: number; still: Still } | null>(null)
  if (index !== committed.current && leaving.current?.to !== index && paper.current && canAnimate()) {
    leaving.current = { to: index, still: still(paper.current) }
  }

  const queue = useRef<Promise<void>>(Promise.resolve())
  const running = useRef<Animation[]>([])
  const waiting = useRef(0)
  const alive = useRef(true)

  useLayoutEffect(() => {
    const from = committed.current
    if (index === from) return
    committed.current = index
    const copy = leaving.current
    leaving.current = null
    if (!copy || copy.to !== index || !host.current || !paper.current) return
    const reduced = reducedMotion()
    const dir: FlipDirection = index > from ? "forward" : "back"
    // Going back, the new sheet's face turns in: copy it now, as it is under the copies.
    const flip = turn(dir, copy.still, reduced ? null : still(paper.current), reduced)
    flip.mount(host.current)

    // Anything still turning hurries up; this flip waits its turn.
    running.current.forEach(fast)
    waiting.current++
    queue.current = queue.current.then(async () => {
      waiting.current--
      if (!alive.current) return flip.remove()
      const anims = flip.start()
      running.current = anims
      if (waiting.current > 0) anims.forEach(fast)
      await Promise.all(anims.map((a) => a.finished.catch(() => undefined)))
      flip.remove()
    })
  }, [index, paper, host])

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      running.current.forEach((a) => a.cancel())
    }
  }, [])
}
