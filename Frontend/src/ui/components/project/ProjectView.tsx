import type React from "react"
import type { Project } from "../../../content/schema"
import { OnThisPage, type TocEntry } from "./OnThisPage"
import { ProjectHeader } from "./ProjectHeader"
import { ProjectPager } from "./ProjectPager"
import { ProjectSection } from "./ProjectSection"
import { buildSections } from "./sections"

interface Props {
  project: Project
  prev?: Project | null
  next?: Project | null
  // The README section. Redesign phase 5 passes the rendered section here (its own <section>
  // with its own heading) once a project has a README cache; until then nothing is passed
  // and nothing is shown. It is listed in "On this page" as "From the repository".
  readme?: React.ReactNode
  // "preview" is the admin's live preview: no links away, no zoom, no side list.
  mode?: "page" | "preview"
}

export const ProjectView: React.FC<Props> = ({ project, prev = null, next = null, readme, mode = "page" }) => {
  const preview = mode === "preview"
  const sections = buildSections(project, { readme, zoomable: !preview })
  const toc: TocEntry[] = sections.filter((s) => s.toc).map((s) => ({ id: s.id, title: s.title }))
  const glanceShown = sections.some((s) => s.id === "at-a-glance")
  // One entry is not worth a side list.
  const showToc = !preview && toc.length >= 2

  return (
    <article className={`mx-auto max-w-6xl px-4 ${preview ? "pb-8 pt-6" : "pb-20 pt-24 md:pt-28"}`}>
      <ProjectHeader project={project} showStackChips={!glanceShown} linked={!preview} />
      <div className={`mt-12 grid gap-10 ${showToc ? "lg:grid-cols-[minmax(0,1fr)_13rem]" : ""}`}>
        <div className="min-w-0 space-y-12">
          {sections.map((s) =>
            s.id === "at-a-glance" || s.id === "readme" ? (
              <div key={s.id}>{s.render()}</div>
            ) : (
              <ProjectSection key={s.id} id={s.id} title={s.title}>
                {s.render()}
              </ProjectSection>
            ),
          )}
        </div>
        {showToc && (
          <aside className="hidden lg:block">
            <OnThisPage entries={toc} />
          </aside>
        )}
      </div>
      {!preview && <ProjectPager prev={prev} next={next} />}
    </article>
  )
}

export default ProjectView
