import type { Plugin } from 'vite';
import type { LineIndex } from '../src/content/lineIndex.ts';

export const LINE_INDEX_ID: 'virtual:line-index';
export function readLineIndex(contentDir: string): LineIndex;
export function lineIndexPlugin(contentDir?: string): Plugin;
