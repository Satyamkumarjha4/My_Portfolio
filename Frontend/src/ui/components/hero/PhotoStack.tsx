import type React from "react"
import { useState } from "react"

// Tilt and offset of the frames, from the top of the stack down. Frames deeper than these sit
// exactly under the last one, so any number of photos makes a stack of the same size.
const TILT = [-2, 3, -5]
const OFFSET: readonly (readonly [number, number])[] = [
  [0, 0],
  [8, 6],
  [16, 12],
]

// A photo: its path in public/, its half-width copy, and what it shows.
export interface Photo {
  src: string
  small: string
  alt: string
}

interface Props {
  photos: readonly Photo[]
  // The files in public/photos/: a photo whose `src` is not here is left out.
  present?: readonly string[]
}

// The frame's size: 320x384 from sm up and 280x340 on phones. The picture area inside it (the
// frame less its mat: 10px at the sides and top, 54px at the bottom) is 300x320 and 260x276,
// 15:16 like the files. The browser picks the 600 copy, or the 1200 one on 3x screens.
const FRAME = "h-[340px] w-[280px] sm:h-[384px] sm:w-[320px]"
const SIZES = "(min-width: 640px) 300px, 260px"

const Picture: React.FC<{ photo: Photo; present: readonly string[]; eager: boolean }> = ({ photo, present, eager }) => (
  <img
    src={photo.src}
    srcSet={present.includes(photo.small) ? `${photo.small} 600w, ${photo.src} 1200w` : undefined}
    sizes={SIZES}
    alt={photo.alt}
    width={300}
    height={320}
    decoding="async"
    loading={eager ? "eager" : "lazy"}
    className="absolute inset-x-[10px] top-[10px] h-[calc(100%-64px)] w-[calc(100%-20px)] rounded-[2px] object-cover"
  />
)

const frame = "absolute inset-0 rounded-[4px] border border-rule bg-card"

// The hero's photos, as many as site.ts lists and public/photos/ holds. One is a plain framed
// photo. Two or more are a stack; tapping it brings the next one to the top. The frames have a
// fixed size, so nothing moves when an image arrives. They hold no text: the button's name is its
// label, and the caption under it says which photo is on top (and, to screen readers, what it
// shows). Movement is a CSS transition, which index.css turns off for people who ask for less motion.
const PhotoStack: React.FC<Props> = ({ photos: listed, present = __PHOTOS_PRESENT__ }) => {
  const photos = listed.filter((p) => present.includes(p.src))
  const [top, setTop] = useState(0)
  const count = photos.length
  if (count === 0) return null

  // The gap is wider than the prototype's 14px: the tilted frames reach below the button and covered the caption.
  const column = "flex flex-[1_1_340px] flex-col items-center gap-8"

  if (count === 1)
    return (
      <div className={column}>
        <figure className={`relative m-0 ${FRAME}`}>
          <span className={frame} style={{ transform: `rotate(${TILT[0]}deg)` }}>
            <Picture photo={photos[0]} present={present} eager />
          </span>
        </figure>
      </div>
    )

  // The top photo; a list that got shorter (a file removed while the page was open) starts again.
  const shown = top % count
  return (
    <div className={column}>
      <button
        type="button"
        aria-label="Show the next photo"
        onClick={() => setTop((t) => (t + 1) % count)}
        className={`relative cursor-pointer rounded-sm ${FRAME}`}
      >
        {photos.map((photo, i) => {
          // 0 = on top.
          const pos = (i - shown + count) % count
          const depth = Math.min(pos, TILT.length - 1)
          const [x, y] = OFFSET[depth]
          return (
            <span
              key={photo.src}
              aria-hidden="true"
              data-pos={pos}
              data-photo={i + 1}
              className={`${frame} transition-transform duration-300 ease-out`}
              style={{ transform: `rotate(${TILT[depth]}deg) translate(${x}px, ${y}px)`, zIndex: count - pos }}
            >
              {/* The first photo is on top when the page opens, so only it loads straight away. */}
              <Picture photo={photo} present={present} eager={i === 0} />
            </span>
          )
        })}
      </button>
      <p aria-live="polite" className="m-0 font-mono text-xs text-muted">
        Tap the stack · photo {shown + 1} of {count}
        <span className="sr-only">: {photos[shown].alt}</span>
      </p>
    </div>
  )
}

export default PhotoStack
