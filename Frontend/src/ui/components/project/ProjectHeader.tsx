import type React from "react"
import { Link } from "react-router-dom"
import { ArrowLeft, ExternalLink, Github } from "lucide-react"
import type { Project } from "../../../content/schema"
import { periodText, summaryOf } from "../../../content/derive"
import { srcSetOf } from "../../../content/images"
import { safeUrl } from "../../utils/safeUrl"
import { hasText, STATUS_LABEL, STATUS_STYLE } from "./labels"
import { StackChips } from "./StackChips"

// Where "All projects" leads: the projects section of the home page.
const PROJECTS_LIST_PATH = "/#projects"

interface Props {
  project: Project
  // The tech stack is shown here as a chip row when "At a glance" has nothing else to show.
  showStackChips: boolean
  // false in the admin preview: no navigation away.
  linked?: boolean
}

export const ProjectHeader: React.FC<Props> = ({ project, showStackChips, linked = true }) => {
  const summary = summaryOf(project)
  const showDemo = Boolean(project.demoUrl) && project.status !== "archived"
  const button = "inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium"
  return (
    <header>
      {linked && (
        <nav aria-label="Breadcrumb" className="mb-6">
          <Link to={PROJECTS_LIST_PATH} className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            All projects
          </Link>
        </nav>
      )}
      <div className="grid items-center gap-8 md:grid-cols-2">
        <div className="min-w-0">
          {(project.status || periodText(project)) && (
            <p className="mb-3 flex flex-wrap items-center gap-3 text-sm text-gray-400">
              {project.status && (
                <span className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${STATUS_STYLE[project.status]}`}>
                  {STATUS_LABEL[project.status]}
                </span>
              )}
              {periodText(project) && <span>{periodText(project)}</span>}
            </p>
          )}
          <h1 className="text-3xl font-bold tracking-tight text-white md:text-4xl">{project.title}</h1>
          {summary && <p className="mt-4 text-lg leading-relaxed text-gray-300">{summary}</p>}
          <div className="mt-6 flex flex-wrap gap-3">
            {project.githubUrl && (
              <a
                href={safeUrl(project.githubUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className={`${button} bg-gray-700 text-white hover:bg-gray-600`}
              >
                <Github className="h-4 w-4" aria-hidden="true" />
                GitHub
              </a>
            )}
            {showDemo && (
              <a
                href={safeUrl(project.demoUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className={`${button} bg-indigo-500 text-white hover:bg-indigo-600`}
              >
                Live demo
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            )}
          </div>
          {showStackChips && project.techStack.length > 0 && (
            <div className="mt-6">
              <StackChips items={project.techStack} />
            </div>
          )}
        </div>
        {hasText(project.imageUrl) && (
          <img
            src={safeUrl(project.imageUrl)}
            srcSet={srcSetOf(project.imageUrl)}
            sizes="(min-width: 1152px) 544px, (min-width: 768px) 50vw, 100vw"
            alt={hasText(project.imageAlt) ? project.imageAlt : project.title}
            width={1280}
            height={720}
            loading="eager"
            fetchPriority="high"
            decoding="async"
            className="aspect-video w-full rounded-xl border border-gray-700 bg-gray-800 object-contain shadow-lg"
          />
        )}
      </div>
    </header>
  )
}
