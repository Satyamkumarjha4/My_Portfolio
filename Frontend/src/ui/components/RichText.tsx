import type React from "react"
import { parseRichText } from "./richText"

// Renders plain text from the content files as paragraphs, headings and bullet lists. Nothing
// is ever parsed as HTML, so it is safe for any text. The rules (see richText.ts):
//   blank line  -> new paragraph
//   "## text"   -> heading
//   "- text"    -> bullet (consecutive lines make one list)
interface Props {
  text: string
  // Level of "## " headings, so they sit below the section heading they are inside.
  headingLevel?: 3 | 4
  className?: string
}

export const RichText: React.FC<Props> = ({ text, headingLevel = 3, className = "" }) => {
  const blocks = parseRichText(text)
  if (blocks.length === 0) return null
  const Heading = `h${headingLevel}` as "h3" | "h4"
  return (
    <div className={`space-y-3 ${className}`}>
      {blocks.map((b, i) => {
        if (b.kind === "heading") {
          return (
            <Heading key={i} className="pt-2 text-lg font-semibold text-white">
              {b.text}
            </Heading>
          )
        }
        if (b.kind === "list") {
          return (
            <ul key={i} className="list-disc space-y-1 pl-5 text-gray-300 marker:text-indigo-400">
              {b.items.map((item, j) => (
                <li key={j} className="leading-relaxed">
                  {item}
                </li>
              ))}
            </ul>
          )
        }
        return (
          <p key={i} className="whitespace-pre-line leading-relaxed text-gray-300">
            {b.text}
          </p>
        )
      })}
    </div>
  )
}

export default RichText
