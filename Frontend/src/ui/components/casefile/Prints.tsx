import type React from "react"
import { useState } from "react"
import type { Shot } from "../../../content/files"
import { srcSetOf } from "../../../content/images"
import { safeUrl } from "../../utils/safeUrl"
import { ImageLightbox } from "../ImageLightbox"

// The tilt of each print, in turn (as in the prototype).
const TILT = ["-rotate-[1.5deg]", "rotate-1", "-rotate-[0.6deg]", "rotate-[1.4deg]"]

// The screenshots of a project as photo prints laid on the paper. Each opens the lightbox.
const Prints: React.FC<{ shots: readonly Shot[]; zoomable?: boolean }> = ({ shots, zoomable = true }) => {
  const [open, setOpen] = useState<number | null>(null)
  if (shots.length === 0) return null
  return (
    <>
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-[18px] p-0">
        {shots.map((s, i) => {
          const img = (
            <img
              src={safeUrl(s.src)}
              srcSet={srcSetOf(s.src)}
              sizes="(min-width: 1024px) 480px, (min-width: 640px) 45vw, 90vw"
              alt={s.alt}
              loading="lazy"
              decoding="async"
              width={1600}
              height={1000}
              className="block aspect-[16/10] h-auto w-full border border-file-paper-edge object-cover object-top"
            />
          )
          return (
            <li key={`${s.src}-${i}`}>
              <figure className={`m-0 border border-file-paper-edge bg-file-photo px-2.5 pt-2.5 pb-3 shadow-[0_1px_2px_rgb(0_0_0/0.08)] ${TILT[i % TILT.length]}`}>
                {zoomable ? (
                  <button type="button" onClick={() => setOpen(i)} className="block w-full cursor-zoom-in" aria-label={`Enlarge: ${s.alt}`}>
                    {img}
                  </button>
                ) : (
                  img
                )}
                {s.caption && <figcaption className="mt-2 font-mono text-xs">{s.caption}</figcaption>}
              </figure>
            </li>
          )
        })}
      </ul>
      {open !== null && <ImageLightbox images={shots} index={open} onIndexChange={setOpen} onClose={() => setOpen(null)} />}
    </>
  )
}

export default Prints
