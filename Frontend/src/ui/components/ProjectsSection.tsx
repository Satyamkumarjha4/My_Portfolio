import type React from "react"
import { useContent } from "../hooks/useContent"
import { EmptyBlock } from "./AsyncState"
import { ProjectCard } from "./ProjectCard"
import { Section } from "./Section"

// Every project as a short card, in the content's own order (sortOrder, then title).
const ProjectsSection: React.FC = () => {
  const projects = useContent("projects")
  return (
    <Section
      id="projects"
      title="Featured Projects"
      subtitle="A collection of my most significant work showcasing best of my skills and experience in software development."
    >
      <div className="mx-auto max-w-6xl px-6 pb-16 pt-12">
        {projects.length === 0 ? (
          <EmptyBlock message="No projects yet." />
        ) : (
          <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <li key={project.id}>
                <ProjectCard project={project} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Section>
  )
}

export default ProjectsSection
