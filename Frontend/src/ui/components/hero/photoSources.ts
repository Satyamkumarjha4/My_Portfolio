// Which file of a hero photo the browser loads, shared by the photo stack (PhotoStack.tsx) and the
// build, which preloads the first photo on the home page (scripts/postbuild.mjs), so both ask for
// the same file. The picture area is 300px wide from sm up and 260px on phones: the browser picks
// the 600 copy, or the 1200 one on 3x screens.

export interface PhotoFiles {
  src: string
  small: string
}

export const PHOTO_SIZES = "(min-width: 640px) 300px, 260px"

export const photoSrcSet = (photo: PhotoFiles, present: readonly string[]): string | undefined =>
  present.includes(photo.small) ? `${photo.small} 600w, ${photo.src} 1200w` : undefined

// The photo on top when the page opens: the first one in site.ts whose file is there.
export const firstPhoto = <P extends PhotoFiles>(photos: readonly P[], present: readonly string[]): P | undefined =>
  photos.find((p) => present.includes(p.src))
