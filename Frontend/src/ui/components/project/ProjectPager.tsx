import type React from "react"
import { Link } from "react-router-dom"
import { ArrowLeft, ArrowRight } from "lucide-react"
import type { Project } from "../../../content/schema"
import { projectPath } from "../../../content/meta"

interface Props {
  prev: Project | null
  next: Project | null
}

const card = "group flex flex-col gap-1 rounded-xl border border-gray-700 bg-gray-800/60 p-5 hover:border-indigo-500/60"

export const ProjectPager: React.FC<Props> = ({ prev, next }) => {
  if (!prev && !next) return null
  return (
    <nav aria-label="More projects" className="mt-16 grid gap-4 border-t border-gray-800 pt-8 sm:grid-cols-2">
      {prev ? (
        <Link to={projectPath(prev.slug)} rel="prev" className={card}>
          <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-400">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Previous project
          </span>
          <span className="font-semibold text-white group-hover:text-indigo-300">{prev.title}</span>
        </Link>
      ) : (
        <span className="hidden sm:block" />
      )}
      {next && (
        <Link to={projectPath(next.slug)} rel="next" className={`${card} sm:items-end sm:text-right`}>
          <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-400">
            Next project <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-semibold text-white group-hover:text-indigo-300">{next.title}</span>
        </Link>
      )}
    </nav>
  )
}
