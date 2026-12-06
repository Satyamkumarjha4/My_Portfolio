import '@testing-library/jest-dom/vitest'
import { afterEach, vi } from 'vitest'
import { MockIntersectionObserver } from './intersection'

// jsdom has no IntersectionObserver, scrollIntoView or Element.scrollBy (a chip row scrolls a focused
// chip into view with it, useEdgeFade.ts); tests that care replace/inspect these.
vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
// (Some test files run in the node environment, where there is no DOM at all.)
if (typeof Element !== 'undefined') {
  Element.prototype.scrollIntoView = vi.fn()
  Element.prototype.scrollBy = vi.fn() as typeof Element.prototype.scrollBy
}
if (typeof window !== 'undefined') window.scrollTo = vi.fn() as typeof window.scrollTo

afterEach(() => {
  MockIntersectionObserver.reset()
})

// jsdom has no matchMedia (the media-query hooks need it): nothing matches.
if (typeof window !== 'undefined') window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  addListener: () => undefined,
  removeListener: () => undefined,
  dispatchEvent: () => false,
})) as typeof window.matchMedia
