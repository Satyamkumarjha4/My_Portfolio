# The footer reveal (v3)

At the end of the home page, `<main>` lifts away from the footer (the terminus: the "Contact me" card,
its photo and the colophon), which sits behind the page.

## What happens

- **The dome.** `<main>`'s bottom edge is a curve cut with `clip-path`, like a horizon. While the footer
  is covered it rests at its full depth (96 px, 56 px under 600 px wide); as the footer is uncovered the
  dome flattens.
- **The horizon line.** A glowing line follows the curve (`components/terminus/Horizon.tsx`, an SVG with
  a gradient), drawn from the same path.
- **The card.** The footer's photo card settles into place (it rises 28 px and grows from 95.5% to full
  size) while a shade over the footer fades.
- **The spring.** The scroll speed adds a small "kick": scrolling down fast deepens the dome a little,
  scrolling up flattens it, then it springs back.

Everything follows one number, `p`: how much of the footer is uncovered (0 to 1), against the footer's
height or the window's, whichever is smaller.

## Where it lives

- `Frontend/src/ui/utils/reveal.ts`: the maths, pure (`revealProgress`, `springStep`, `revealFrame`,
  `domeClip`, `glowPath`), tested in `reveal.test.ts`.
- `Frontend/src/ui/hooks/useTerminusReveal.ts`: draws it. A frame is asked for on scroll, on resize and
  when `<main>` or the footer changes size (ResizeObserver); frames keep coming only while the spring
  moves. Styles are written straight to the elements, and only when they change: no React state, no
  re-render while scrolling.
- More than 200 px from the window, `<main>`'s edge cannot show: the dome stays at rest and scrolling
  the rest of the page never touches the clip.

## Less motion

With `prefers-reduced-motion: reduce` nothing moves: the dome stays at half its depth, the card and the
shade stay put, and there is no spring. Only the glowing line fades as the footer shows.

## Phones

The same reveal, with the shallower dome. Under the card's photo the colour of the photo's bottom edge
(`terminus.photo.edge` in `site.json`, measured when the photo is uploaded in the admin) continues the
picture into the card below it.
