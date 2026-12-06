// Project screenshots made for this site sit in a folder per project:
// public/project_images/<slug>/<n>.webp, 1600 px wide, with <n>-800.webp beside it.
// Other pictures (uploads from the admin, external URLs) come in one size only.
const TWO_SIZES = /^\/project_images\/[a-z0-9-]+\/\d+\.webp$/;

export const smallImageOf = (src: string): string | undefined =>
  TWO_SIZES.test(src) ? src.replace(/\.webp$/, '-800.webp') : undefined;

export const srcSetOf = (src: string): string | undefined => {
  const small = smallImageOf(src);
  return small && `${small} 800w, ${src} 1600w`;
};
