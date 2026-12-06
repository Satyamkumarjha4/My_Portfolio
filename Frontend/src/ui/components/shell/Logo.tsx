import type React from "react"
import { useId } from "react"

// The SKJ monogram (public/S.svg is the same drawing, as the favicon). Three tones, so it follows
// the theme exactly instead of being inverted: the S and J are the text colour, the K a grey mixed
// from the text and page colours, and the cut-outs between the letters the page colour.
// Paths: the original trace, cropped to the mark and optimised with svgo (integer precision).
const Logo: React.FC<{ label: string; className?: string }> = ({ label, className = "" }) => {
  const id = useId()
  return (
    <svg role="img" aria-labelledby={id} viewBox="160 110 195 222" fill="currentColor" className={`w-auto shrink-0 ${className}`}>
      <title id={id}>{label}</title>
      <path className="fill-[color-mix(in_srgb,var(--ink)_40%,var(--bg))]" d="M250 122q10 5 21 3l2-9h3l1 48 10-11 9-9 2-3 4-4q3-3 3-7 0-3-4-5l-6-1-3-1h-3v-3h64v3h-2l-4 1h-3q-4 1-7 5l-1 8v9l-1 133c0 14 0 30-10 42q-13 11-30 9h-7v-4l12-4 2-5 1-2q2-6 1-13l-6-6-8-8-2-3-2-5h-2v2q-6 17-21 24c-17 8-39 8-57 4l-3-1-12-2h-9v-3l5-1q-7-4-15-2l-5 3-1 5h-4v-80h4v2c2 22 4 43 20 60l12 8 1-13v-2l1-57c1-10 1-10-3-19l-9-6c-11-9-22-20-25-34q-3-21 9-37l8-7h2v-4l4-1 15-4q26-6 49 7" />
      <path d="M289 120h64v3h-2l-4 1h-3q-4 1-7 5l-1 8v9l-1 133c0 14 0 30-10 42q-13 11-30 9h-7v-4l12-4 2-5 1-2q3-11 3-22V136l-2-9q-4-3-9-3l-3-1h-3z" />
      <path className="fill-bg" d="M305 138h1v121l-8-9-2-3-1-2-4-5-1-3-8-10-1-4-2 1-2 1-3 1h-4l-8-6-17-13 5-8 2-2 2-2 2-2 13-15 3-2v3h4l-1-4q1-8 8-13l9-9z" />
      <path className="fill-bg" d="M245 125q11 6 18 17l1 1 7 17 1 3v8q-5 8-11 12l-6 6-1 2-4 5-3 3-2 2q-1 3-6 2l-11-7q-2-7-1-15v-48q1-6 7-9 6-2 11 1" />
      <path d="m189 123 7 3-1 7-2 13v3q0 9 4 16 3 4 2 8v37l-16-12-1-1c-9-9-19-20-19-33-1-15 1-24 11-35q6-7 15-6m48 90q4 2 7 6l1 2 2 3 12 18 2 2 8 12 2 3 5 6 2 3 1 3c5 6 5 6 5 10q-5 16-19 24c-17 9-40 9-59 5l-5-2v-1h45q0-3-4-5l2-1q10-5 14-15 5-15-3-28-9-15-24-24-3-2-4-5-1-4 3-8l3-3z" />
      <path className="fill-bg" d="m228 231 4 3 3 1c11 8 22 19 25 33q2 15-6 27-7 8-17 8-4 0-7-3-2-4-2-10z" />
      <path d="M162 229h4v2c2 22 4 43 20 60l11 8q-3 4-8 4l-3-1q-8-3-17 0-3 3-3 7h-4zm111-113h3v49l-2 4-2 1-1-3q-2-13-9-25l-1-2q-8-11-20-16v-1h5l1-3 2 1q10 7 22 4z" />
      <path className="fill-[color-mix(in_srgb,var(--ink)_40%,var(--bg))]" d="M305 133h2v128l-2-4V139l-3 3-2 2-5 6-28 27 5-8 2-2 2-2 27-30z" />
      <path d="m243 118 2 2h-56c15-11 38-9 54-2" />
      <path className="fill-bg" d="m199 130 1 11v29q-3-2-5-8l-1-2-1-2-1-2v-12q-1-7 3-13z" />
      <path d="M243 207q6 1 11 6l2 1 14 12v1q-13 2-21-7-5-4-8-11zm-15-11c12 6 12 6 13 10l-13 13z" />
      <path className="fill-[color-mix(in_srgb,var(--ink)_40%,var(--bg))]" d="M334 293h1v3l3 4 14 4v3h-20z" />
      <path d="M275 171h1v8h-3v-6z" />
    </svg>
  )
}

export default Logo
