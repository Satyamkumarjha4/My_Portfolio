import type React from "react"
import type { Project } from "../../../content/schema"
import { RichText } from "../RichText"
import { AtAGlance } from "./AtAGlance"
import { Figure, Gallery } from "./Gallery"
import { glanceRows, hasText } from "./labels"
import { Metrics } from "./Metrics"
import { StackTable } from "./StackTable"

export interface SectionDef {
  id: string
  title: string
  show: boolean
  // Listed in "On this page". The facts box has no heading, so it is not.
  toc: boolean
  render: () => React.ReactNode
}

const listLines = (items: readonly string[]) => (
  <ul className="list-disc space-y-2 pl-5 text-gray-300 marker:text-indigo-400">
    {items.map((item, i) => (
      <li key={i} className="leading-relaxed">
        {item}
      </li>
    ))}
  </ul>
)

// The sections of a project page, in reading order: facts, impact, story, depth. A section
// is in the list only when its data is not empty, and "On this page" is built from the same
// filtered list, so a heading without content cannot exist.
export const buildSections = (project: Project, { readme, zoomable = true }: { readme?: React.ReactNode; zoomable?: boolean } = {}): SectionDef[] => {
  const rows = glanceRows(project)
  const hasApproach = hasText(project.approach)
  const defs: SectionDef[] = [
    {
      id: "at-a-glance",
      title: "At a glance",
      show: rows.length > 0,
      toc: false,
      render: () => <AtAGlance rows={rows} techStack={project.techStack} />,
    },
    {
      id: "results",
      title: "Results",
      show: (project.metrics?.length ?? 0) > 0,
      toc: true,
      render: () => <Metrics metrics={project.metrics ?? []} />,
    },
    {
      id: "overview",
      title: "Overview",
      show: hasText(project.description),
      toc: true,
      render: () => <RichText text={project.description} />,
    },
    {
      id: "problem",
      title: "The problem",
      show: hasText(project.problem),
      toc: true,
      render: () => <RichText text={project.problem ?? ""} />,
    },
    {
      id: "approach",
      title: "Approach & architecture",
      show: hasApproach || project.architecture !== undefined,
      toc: true,
      render: () => (
        <div className="space-y-6">
          {hasApproach && <RichText text={project.approach ?? ""} />}
          {project.architecture && <Figure image={project.architecture} zoomable={zoomable} />}
        </div>
      ),
    },
    {
      id: "features",
      title: "Key features",
      show: (project.highlights?.length ?? 0) > 0,
      toc: true,
      render: () => listLines(project.highlights ?? []),
    },
    {
      id: "tech-stack",
      title: "Tech stack",
      show: (project.stackDetails?.length ?? 0) > 0,
      toc: true,
      render: () => <StackTable rows={project.stackDetails ?? []} />,
    },
    {
      id: "challenges",
      title: "Challenges & learnings",
      show: hasText(project.challenges) || hasText(project.learnings),
      toc: true,
      render: () => (
        <div className="grid gap-8 md:grid-cols-2">
          {hasText(project.challenges) && (
            <div>
              <h3 className="mb-2 text-lg font-semibold text-white">Challenges</h3>
              <RichText text={project.challenges} />
            </div>
          )}
          {hasText(project.learnings) && (
            <div>
              <h3 className="mb-2 text-lg font-semibold text-white">What I learned</h3>
              <RichText text={project.learnings} />
            </div>
          )}
        </div>
      ),
    },
    {
      id: "screenshots",
      title: "Screenshots",
      show: (project.screenshots?.length ?? 0) > 0,
      toc: true,
      render: () => <Gallery images={project.screenshots ?? []} zoomable={zoomable} />,
    },
    {
      // PHASE 5 SLOT: the README section plugs in here, as `readme` on <ProjectView>.
      id: "readme",
      title: "From the repository",
      show: readme !== undefined && readme !== null && readme !== false,
      toc: true,
      render: () => readme,
    },
  ]
  return defs.filter((d) => d.show)
}

// How many of the written sections (the problem, approach, features, stack table, challenges)
// a project has. The README opens by default when there are fewer than two of them.
const WRITTEN_SECTIONS = ["problem", "approach", "features", "tech-stack", "challenges"]
export const countWrittenSections = (project: Project): number =>
  buildSections(project).filter((s) => WRITTEN_SECTIONS.includes(s.id)).length
