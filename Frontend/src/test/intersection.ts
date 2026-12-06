// A controllable IntersectionObserver for jsdom (which has none). Tests flip elements in and
// out of view with `intersect()`.
export class MockIntersectionObserver implements IntersectionObserver {
  static instances: MockIntersectionObserver[] = []
  readonly root: Element | Document | null
  readonly rootMargin: string
  readonly thresholds: ReadonlyArray<number>
  readonly elements = new Set<Element>()
  disconnected = false

  constructor(
    private callback: IntersectionObserverCallback,
    options: IntersectionObserverInit = {},
  ) {
    this.root = options.root ?? null
    this.rootMargin = options.rootMargin ?? '0px'
    this.thresholds = [options.threshold ?? 0].flat()
    MockIntersectionObserver.instances.push(this)
  }
  observe(el: Element) {
    this.elements.add(el)
  }
  unobserve(el: Element) {
    this.elements.delete(el)
  }
  disconnect() {
    this.elements.clear()
    this.disconnected = true
  }
  takeRecords(): IntersectionObserverEntry[] {
    return []
  }
  // Reports a change for the given elements (true = now intersecting).
  trigger(changes: Array<[Element, boolean]>) {
    const entries = changes.map(([target, isIntersecting]) => ({ target, isIntersecting }) as IntersectionObserverEntry)
    this.callback(entries, this)
  }
  static reset() {
    MockIntersectionObserver.instances = []
  }
  static get live() {
    return MockIntersectionObserver.instances.filter((o) => !o.disconnected)
  }
}
