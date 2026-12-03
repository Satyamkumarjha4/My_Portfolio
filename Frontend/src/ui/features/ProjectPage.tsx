import type React from "react"
import { useParams } from "react-router-dom"
import SkipLink from "../components/shell/SkipLink"
import TopBar from "../components/shell/TopBar"
import Footer from "../components/Footer"
import NotFound from "../components/NotFound"
import ScrollToTopButton from "../components/ScrollToTopbutton"
import MotionProvider from "../components/MotionProvider"
import { ProjectView } from "../components/project/ProjectView"
import { ReadmeSection } from "../components/project/ReadmeSection"
import { countWrittenSections } from "../components/project/sections"
import { readmeView } from "../../content/readme/cache"
import { useProject } from "../hooks/useContent"
import { usePageMeta } from "../hooks/usePageMeta"
import { useReadme } from "../hooks/useReadme"
import { projectMeta } from "../../content/meta"

// /projects/:slug. The page itself is ProjectView (pure, also used by the admin preview);
// this wrapper finds the project, sets the page's meta tags and adds the site chrome.
const ProjectPage: React.FC = () => {
  const { slug } = useParams()
  const { project, prev, next } = useProject(slug)
  usePageMeta(project ? projectMeta(project) : null)
  const cache = useReadme(project?.slug)

  if (!project) return <NotFound />

  // The README section exists only when the cache says there is a README worth showing
  // (see readmeView); until that cache has loaded, or when there is none, nothing is passed.
  const readme =
    cache && readmeView(cache) !== "hidden" ? <ReadmeSection cache={cache} open={countWrittenSections(project) < 2} /> : undefined
  return (
    <MotionProvider>
      <SkipLink />
      <TopBar />
      <main id="main-content" tabIndex={-1} className="min-h-screen bg-gray-900 focus:outline-none">
        <ProjectView project={project} prev={prev} next={next} readme={readme} />
      </main>
      <Footer />
      <ScrollToTopButton />
    </MotionProvider>
  )
}

export default ProjectPage
