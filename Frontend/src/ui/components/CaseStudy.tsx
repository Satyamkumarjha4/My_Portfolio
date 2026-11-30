import type React from "react"
import { RichText } from "./RichText"

// The case-study text of the current Projects page (the deprecated `caseStudy` field), shown
// in a collapsed <details>. The text rules are RichText's.
export const CaseStudy: React.FC<{ text: string; title: string }> = ({ text, title }) => (
  <details className="group border-t border-gray-700 px-6 py-4">
    <summary className="cursor-pointer select-none text-sm font-semibold text-indigo-400 hover:text-indigo-300 focus-visible:outline-2">
      Read the case study: how and why {title} was built
    </summary>
    <RichText text={text} headingLevel={4} className="mt-4 max-w-3xl" />
  </details>
)
