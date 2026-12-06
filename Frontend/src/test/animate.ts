import { vi } from 'vitest'

// Web Animations for tests (jsdom has none): every call is recorded with its element, keyframes
// and timing; each animation finishes when the test calls finish(). Call restore() afterwards.
export const animations = () => {
  const calls: { el: Element; keyframes: Keyframe[]; options: KeyframeAnimationOptions; anim: Animation; finish: () => void }[] = []
  const original = Element.prototype.animate
  Element.prototype.animate = function (this: Element, keyframes: Keyframe[] | PropertyIndexedKeyframes | null, options?: number | KeyframeAnimationOptions) {
    let finish = () => {}
    const finished = new Promise<Animation>((resolve) => (finish = () => resolve(anim)))
    const anim = { finished, cancel: vi.fn(), updatePlaybackRate: vi.fn(), playbackRate: 1 } as unknown as Animation
    calls.push({ el: this, keyframes: keyframes as Keyframe[], options: typeof options === 'object' ? options : {}, anim, finish })
    return anim
  } as typeof Element.prototype.animate
  return {
    calls,
    finishAll: () => calls.forEach((c) => c.finish()),
    restore: () => {
      // Deleting the own property brings back jsdom's (absent) one.
      if (original) Element.prototype.animate = original
      else delete (Element.prototype as Partial<Element>).animate
    },
  }
}
