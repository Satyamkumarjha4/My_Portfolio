import type React from "react"
import { useState } from "react"

// Tilt and offset of the frames, from the top of the stack down.
const TILT = [-2, 3, -5]

// A photo: its path in public/, its half-width copy, and what it shows.
export interface Photo {
  src: string
  small: string
  alt: string
}

interface Props {
  photos: readonly Photo[]
  // The files in public/photos/: a photo whose `src` is not here is an empty frame.
  present?: readonly string[]
}

// The size of the picture area (the frame less its mat): about 240x256 from sm up, 15:16 like the
// files, and 220x236 on phones. The browser picks the 600 copy, or the 1200 one on 3x screens.
const SIZES = "(min-width: 640px) 240px, 220px"

// A stack of photo frames; tapping it brings the next one to the top. The frames have a fixed
// size (260x320, and 240x300 on phones: 4:5, centred), so nothing moves when an image arrives. They hold no text: the button's name is its
// label, and the caption under it says which photo is on top (and, to screen readers, what it shows). Movement is a CSS transition, which index.css
// turns off for people who ask for less motion.
const PhotoStack: React.FC<Props> = ({ photos, present = __PHOTOS_PRESENT__ }) => {
  const [top, setTop] = useState(0)
  const count = photos.length
  if (count === 0) return null

  return (
    // The gap is wider than the prototype's 14px: the tilted frames reach below the button and covered the caption.
    <div className="flex flex-[1_1_280px] flex-col items-center gap-8">
      <button
        type="button"
        aria-label="Show the next photo"
        onClick={() => setTop((t) => (t + 1) % count)}
        className="relative h-[300px] w-[240px] cursor-pointer rounded-sm sm:h-[320px] sm:w-[260px]"
      >
        {photos.map((photo, i) => {
          // 0 = on top.
          const pos = (i - top + count) % count
          const shown = present.includes(photo.src)
          return (
            <span
              key={photo.src}
              aria-hidden="true"
              data-pos={pos}
              data-photo={i + 1}
              className="absolute inset-0 rounded-[4px] border border-rule bg-card transition-transform duration-300 ease-out"
              style={{
                transform: `rotate(${TILT[pos % TILT.length]}deg) translate(${pos * 8}px, ${pos * 6}px)`,
                zIndex: count - pos,
              }}
            >
              {/* The picture area of the frame; empty (a quiet tint) until the photo's file exists. */}
              {shown ? (
                // The first photo is on top when the page opens, so only it loads straight away.
                <img
                  src={photo.src}
                  srcSet={present.includes(photo.small) ? `${photo.small} 600w, ${photo.src} 1200w` : undefined}
                  sizes={SIZES}
                  alt={photo.alt}
                  width={240}
                  height={256}
                  decoding="async"
                  loading={i === 0 ? "eager" : "lazy"}
                  className="absolute inset-x-[10px] top-[10px] bottom-[54px] h-[calc(100%-64px)] w-[calc(100%-20px)] rounded-[2px] object-cover"
                />
              ) : (
                <span className="absolute inset-x-[10px] top-[10px] bottom-[54px] rounded-[2px] bg-bg" />
              )}
            </span>
          )
        })}
      </button>
      <p aria-live="polite" className="m-0 font-mono text-xs text-muted">
        Tap the stack · photo {top + 1} of {count}
        <span className="sr-only">: {photos[top].alt}</span>
      </p>
    </div>
  )
}

export default PhotoStack
