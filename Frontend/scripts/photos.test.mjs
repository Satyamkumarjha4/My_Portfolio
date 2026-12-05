// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { PHOTOS, heroMismatch } from './photos.mjs';

describe('photos', () => {
  it('makes every hero photo site.ts lists, and site.ts lists every one it makes', () => {
    expect(heroMismatch()).toEqual({ notMade: [], notListed: [] });
  });

  it('names a photo site.ts lists without a crop, and one made but not listed', () => {
    const listed = [{ src: '/photos/satyam-1.webp' }, { src: '/photos/satyam-9.webp' }];
    const photos = [{ name: 'satyam-1', crop: {} }, { name: 'satyam-2', crop: {} }, { name: 'terminus' }];
    expect(heroMismatch(photos, listed)).toEqual({ notMade: ['/photos/satyam-9.webp'], notListed: ['/photos/satyam-2.webp'] });
  });

  it('writes the hero photos at 1200 and 600 wide, and the terminus at 1920 and 960', () => {
    for (const p of PHOTOS) expect(p.sizes).toEqual(p.crop ? [1200, 600] : [1920, 960]);
  });
});
