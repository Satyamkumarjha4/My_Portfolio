import type React from "react"

interface Props {
  id: string
  title: string
  children: React.ReactNode
}

// A titled block of the project page. Callers only mount it when it has content, so a heading
// is never left without anything under it.
export const ProjectSection: React.FC<Props> = ({ id, title, children }) => (
  <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-24">
    <h2 id={`${id}-heading`} className="mb-4 text-2xl font-bold text-white">
      {title}
    </h2>
    {children}
  </section>
)
