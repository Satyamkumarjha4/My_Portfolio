import type { Plugin } from 'vite';
export const PHOTOS_PRESENT_ID: string;
export function listPhotos(photosDir: string): string[];
export function photosPresentPlugin(photosDir?: string, options?: { fixed?: string[] }): Plugin;
