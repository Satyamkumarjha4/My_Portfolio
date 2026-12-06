# Scrolling (v3)

How the home page scrolls, and where each piece lives in `Frontend/src/ui/`.

## Two layers

1. **Lenis** (`utils/smoothScroll.ts`) eases the window's scroll on a **wheel or trackpad** only. It
   starts when the page has a fine pointer or hover (`any-pointer: fine` / `any-hover: hover`) and
   the visitor has not asked for less motion. Phones, tablets and reduced motion get native scrolling,
   and never download Lenis (it is its own chunk, about 6.6 kB gzipped, imported after the page).
   - One instance, one rAF loop (`autoRaf`), destroyed on unmount and on hot reload.
   - `syncTouch: false`: a finger always scrolls natively.
   - Lenis moves the real `window.scrollY`, so everything that reads the scroll (the footer reveal,
     the top bar, Back to the top, the hash) keeps reading the scroll event as before.
   - Inner scrollers carry `data-lenis-prevent` (the journey's timeline, a case file's sheet, the phone
     menu): the wheel scrolls them natively, and at their end the page carries on.
   - `lockScroll(reason)` / `unlockScroll(reason)` hold the page still while the menu or a dialog is
     open: Lenis stops, and `<html data-scroll-locked>` hides the overflow, keeping the scrollbar's room
     only where a scrollbar takes room, so nothing moves sideways.
   - `jumpTo(y)` and `syncSmooth()`: an instant scroll (Back/Forward, a deep link, `scrollIntoView`)
     that Lenis takes as its own place instead of easing away from it.

2. **The hero ↔ journey glide** (`utils/snap.ts` decides, `hooks/useSectionSnap.ts` carries it out,
   `utils/glide.ts` moves). Between the hero and "My journey" the page never rests half-way: a gesture
   down from the hero glides to the journey's top (J, the journey's top minus the sticky top bar), and a
   gesture up from J glides to the hero. Below J (the toolkit, the footer) the page scrolls freely, with
   Lenis on a wheel. There is no snap between the journey and the toolkit.
   - The glide is 600 ms, ease-in-out cubic. With Lenis running it is `lenis.scrollTo` (locked against
     the wheel until it lands), otherwise one `requestAnimationFrame` step at a time. With reduced
     motion it is an instant jump.
   - While it runs every scroll input is ignored (`gliding()`), and the rest of that gesture is
     swallowed afterwards (`absorbing()`), so a trackpad's momentum cannot start a second glide.
   - Touch: a swipe counts after 28 px; a touch that moves more sideways than up or down (8 px) is left
     to the browser (a row of chips), so a sideways swipe never glides the page.
   - "One screen" (at least 768×640): the journey is one window tall and its timeline scrolls by itself;
     at J a gesture over the list scrolls the list, the scroll keys drive it from anywhere, and at the
     list's end the page goes on.
   - `decideSnap` is pure and covered rule by rule in `utils/snap.test.ts`; `e2e/snap.spec.ts` and
     `e2e/touch.spec.ts` check it in a real browser (wheel, keys, a CDP finger).

## Links and Back to the top

`utils/scrollToSection.ts` and `glideTo()`: a link to a section glides there (600 ms) and puts focus on
its heading; Back to the top glides to 0 and focuses the hero's name. The phone menu closes first (it
releases its scroll lock synchronously), then the link glides.

## When something feels wrong

- A wheel scroll that does nothing: something called `lockScroll` and never `unlockScroll` (check
  `<html data-scroll-locked>`), or an element without `data-lenis-prevent` is scrolling by itself.
- A glide that fires twice: the gesture's tail was not absorbed; see `FRESH_MS` (220 ms) in `useSectionSnap.ts`.
- A page that jumps after Back: the restore should go through `jumpTo`, not `window.scrollTo`.
