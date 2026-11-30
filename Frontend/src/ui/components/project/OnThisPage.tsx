import type React from "react"
import { useScrollSpy } from "../../hooks/useScrollSpy"

export interface TocEntry {
  id: string
  title: string
}

export const OnThisPage: React.FC<{ entries: readonly TocEntry[] }> = ({ entries }) => {
  const active = useScrollSpy(entries.map((e) => e.id))
  return (
    <nav aria-label="On this page" className="sticky top-28">
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-400">On this page</h2>
      <ol className="space-y-1 border-l border-gray-700">
        {entries.map((e) => (
          <li key={e.id}>
            <a
              href={`#${e.id}`}
              aria-current={active === e.id ? "location" : undefined}
              className={`-ml-px block border-l-2 py-1 pl-3 text-sm ${
                active === e.id ? "border-indigo-400 font-medium text-white" : "border-transparent text-gray-400 hover:text-gray-200"
              }`}
            >
              {e.title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}
