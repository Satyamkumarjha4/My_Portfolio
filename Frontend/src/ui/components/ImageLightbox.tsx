import type React from "react"
import { useEffect } from "react"
import { ChevronLeft, ChevronRight, X } from "lucide-react"
import { useEscapeKey } from "../hooks/useEscapeKey"
import { useFocusTrap } from "../hooks/useFocusTrap"
import { safeUrl } from "../utils/safeUrl"
import { lockScroll, unlockScroll } from "../utils/smoothScroll"

export interface LightboxImage {
  src: string
  alt: string
  caption?: string
}

interface Props {
  images: readonly LightboxImage[]
  index: number
  onIndexChange: (index: number) => void
  onClose: () => void
}

// A full-screen image viewer: Escape or a click on the backdrop closes it, the arrow keys and
// buttons step through the gallery. Focus is trapped inside and returns to the thumbnail
// that opened it. Mount it only while it is open.
export const ImageLightbox: React.FC<Props> = ({ images, index, onIndexChange, onClose }) => {
  const trapRef = useFocusTrap<HTMLDivElement>()
  useEscapeKey(onClose)
  const image = images[index]
  const many = images.length > 1

  // The page holds still behind it (Lenis stopped, utils/smoothScroll.ts).
  useEffect(() => {
    lockScroll("lightbox")
    return () => unlockScroll("lightbox")
  }, [])

  const step = (by: -1 | 1) => onIndexChange((index + by + images.length) % images.length)

  useEffect(() => {
    if (!many) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") onIndexChange((index - 1 + images.length) % images.length)
      if (e.key === "ArrowRight") onIndexChange((index + 1) % images.length)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [many, index, images.length, onIndexChange])

  if (!image) return null

  const button =
    "absolute z-10 rounded-full bg-gray-800/90 p-2 text-white hover:bg-gray-700 focus-visible:outline-2"

  return (
    <div
      ref={trapRef}
      role="dialog"
      aria-modal="true"
      data-lenis-prevent=""
      aria-label={many ? `Image ${index + 1} of ${images.length}` : "Image"}
      tabIndex={-1}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-4 focus:outline-none"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <button type="button" onClick={onClose} aria-label="Close image" className={`${button} right-4 top-4`}>
        <X className="h-6 w-6" aria-hidden="true" />
      </button>
      {many && (
        <>
          <button type="button" onClick={() => step(-1)} aria-label="Previous image" className={`${button} left-4 top-1/2 -translate-y-1/2`}>
            <ChevronLeft className="h-6 w-6" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => step(1)} aria-label="Next image" className={`${button} right-4 top-1/2 -translate-y-1/2`}>
            <ChevronRight className="h-6 w-6" aria-hidden="true" />
          </button>
        </>
      )}
      <figure className="flex max-h-full max-w-5xl flex-col items-center">
        <img src={safeUrl(image.src)} alt={image.alt} className="max-h-[80vh] w-auto max-w-full rounded-lg object-contain" />
        {image.caption && <figcaption className="mt-3 text-center text-sm text-gray-300">{image.caption}</figcaption>}
      </figure>
    </div>
  )
}

