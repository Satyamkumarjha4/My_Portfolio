import type React from "react"
import { useState } from "react"
import { ImageLightbox, type LightboxImage } from "../ImageLightbox"
import { safeUrl } from "../../utils/safeUrl"
import { srcSetOf } from "../../../content/images"

interface FigureProps {
  image: LightboxImage
  // false = a plain picture (the admin preview, which is already inside a dialog).
  zoomable?: boolean
}

const Thumb: React.FC<{ image: LightboxImage; onOpen?: () => void }> = ({ image, onOpen }) => {
  const img = (
    <img
      src={safeUrl(image.src)}
      srcSet={srcSetOf(image.src)}
      sizes="(min-width: 640px) 560px, 100vw"
      alt={image.alt}
      loading="lazy"
      decoding="async"
      className="w-full rounded-lg border border-gray-700 bg-gray-800 object-cover object-top"
    />
  )
  return (
    <figure>
      {onOpen ? (
        <button type="button" onClick={onOpen} aria-label={`Enlarge: ${image.alt}`} className="block w-full cursor-zoom-in rounded-lg">
          {img}
        </button>
      ) : (
        img
      )}
      {image.caption && <figcaption className="mt-2 text-sm text-gray-400">{image.caption}</figcaption>}
    </figure>
  )
}

// One picture that opens in the lightbox when clicked (the architecture diagram).
export const Figure: React.FC<FigureProps> = ({ image, zoomable = true }) => {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Thumb image={image} onOpen={zoomable ? () => setOpen(true) : undefined} />
      {open && <ImageLightbox images={[image]} index={0} onIndexChange={() => undefined} onClose={() => setOpen(false)} />}
    </>
  )
}

// A grid of pictures; clicking one opens the lightbox on it, with arrows to step through.
export const Gallery: React.FC<{ images: readonly LightboxImage[]; zoomable?: boolean }> = ({ images, zoomable = true }) => {
  const [open, setOpen] = useState<number | null>(null)
  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2">
        {images.map((image, i) => (
          <li key={`${image.src}-${i}`}>
            <Thumb image={image} onOpen={zoomable ? () => setOpen(i) : undefined} />
          </li>
        ))}
      </ul>
      {open !== null && <ImageLightbox images={images} index={open} onIndexChange={setOpen} onClose={() => setOpen(null)} />}
    </>
  )
}
