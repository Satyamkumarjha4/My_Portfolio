import '@testing-library/jest-dom/vitest'
import { afterEach, vi } from 'vitest'
import { MockIntersectionObserver } from './intersection'

// jsdom has no IntersectionObserver or scrollIntoView; tests that care replace/inspect these.
vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
// (Some test files run in the node environment, where there is no DOM at all.)
if (typeof Element !== 'undefined') Element.prototype.scrollIntoView = vi.fn()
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
