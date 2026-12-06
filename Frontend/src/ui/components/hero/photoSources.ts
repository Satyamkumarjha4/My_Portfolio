// Which file of a hero photo the browser loads, shared by the photo stack (PhotoStack.tsx) and the
// build, which preloads the photos on show on the home page (scripts/postbuild.mjs), so both ask
// for the same file. The picture area is 300px wide from sm up and 260px on phones: the browser picks
// the 600 copy, or the 1200 one on 3x screens.

export interface PhotoFiles {
  src: string
  small: string
}

export const PHOTO_SIZES = "(min-width: 640px) 300px, 260px"

export const photoSrcSet = (photo: PhotoFiles, present: readonly string[]): string | undefined =>
  present.includes(photo.small) ? `${photo.small} 600w, ${photo.src} 1200w` : undefined

// How many photos show when the page opens: the one on top and the two tilted behind it (PhotoStack's
// TILT has one tilt for each). The one tilted most has the largest box, so the browser takes it as
// the largest image on the first screen (LCP), though the top one covers most of it: all of them
// load first.
export const PHOTOS_ON_SHOW = 3

// The photos on show when the page opens: the first ones in site.ts whose file is there.
export const photosOnShow = <P extends PhotoFiles>(photos: readonly P[], present: readonly string[]): P[] =>
  photos.filter((p) => present.includes(p.src)).slice(0, PHOTOS_ON_SHOW)
