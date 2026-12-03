import type React from "react"
import { Link } from "react-router-dom"
import { ArrowRight, ExternalLink, Github } from "lucide-react"
import type { Project } from "../../content/schema"
import { summaryOf } from "../../content/derive"
import { srcSetOf } from "../../content/images"
import { projectPath } from "../../content/meta"
import { safeUrl } from "../utils/safeUrl"
import { STATUS_LABEL, STATUS_STYLE } from "./project/labels"

const MAX_TAGS = 4

// A short card: picture, title, a two-line summary, up to four tags and the links. The whole
// card opens the project page through a "stretched link" (the title's ::after covers the
// card), and the GitHub / live buttons sit above it, so no link is nested in another.
export const ProjectCard: React.FC<{ project: Project }> = ({ project }) => {
  const showDemo = Boolean(project.demoUrl) && project.status !== "archived"
  const tags = project.tags.slice(0, MAX_TAGS)
  const more = project.tags.length - tags.length
  const iconButton =
    "relative z-10 rounded-full p-2 text-gray-300 hover:bg-gray-700 hover:text-white focus-visible:outline-2"

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-gray-700 bg-gray-800 transition-colors hover:border-indigo-500/60 focus-within:border-indigo-500/60">
      <img
        src={safeUrl(project.imageUrl)}
        srcSet={srcSetOf(project.imageUrl)}
        sizes="(min-width: 1024px) 360px, (min-width: 768px) 50vw, 100vw"
        alt=""
        width={640}
        height={360}
        loading="lazy"
        decoding="async"
        className="aspect-video w-full bg-gray-900 object-cover object-top"
      />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-semibold leading-snug text-white">
            <Link
              to={projectPath(project.slug)}
              className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-2 focus-visible:outline-indigo-400"
            >
              {project.title}
            </Link>
          </h3>
          {project.status && (
            <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[project.status]}`}>
              {STATUS_LABEL[project.status]}
            </span>
          )}
        </div>
        <p className="line-clamp-2 text-sm leading-relaxed text-gray-300">{summaryOf(project)}</p>
        {tags.length > 0 && (
          <ul aria-label="Tags" className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <li key={tag} className="rounded-full bg-gray-700 px-2.5 py-0.5 text-xs font-medium text-gray-200">
                {tag}
              </li>
            ))}
            {more > 0 && <li className="rounded-full px-2.5 py-0.5 text-xs text-gray-400">+{more}</li>}
          </ul>
        )}
        <div className="mt-auto flex items-center justify-between pt-2">
          <span aria-hidden="true" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-400 group-hover:text-indigo-300">
            Case study
            <ArrowRight className="h-4 w-4" />
          </span>
          <div className="-mr-2 flex items-center">
            {project.githubUrl && (
              <a
                href={safeUrl(project.githubUrl)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${project.title}: source code on GitHub`}
                className={iconButton}
              >
                <Github className="h-5 w-5" aria-hidden="true" />
              </a>
            )}
            {showDemo && (
              <a
                href={safeUrl(project.demoUrl)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${project.title}: live demo`}
                className={iconButton}
              >
                <ExternalLink className="h-5 w-5" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}

