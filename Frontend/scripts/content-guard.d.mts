export interface Found {
  index: number;
  length: number;
}
export const FORBIDDEN_TERMS: Set<string>;
export const CONTENT_TARGETS: string[];
export const DIST_TARGETS: string[];
export function termSet(terms: string[]): Set<string>;
export function findForbidden(text: string, terms: Set<string>): Found[];
export function findPhones(text: string, file?: string): Found[];
