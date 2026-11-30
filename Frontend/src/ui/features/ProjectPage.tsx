import type React from "react"
import { useParams } from "react-router-dom"
import Navbar from "../components/Navbar"
import Footer from "../components/Footer"
import NotFound from "../components/NotFound"
import ScrollToTopButton from "../components/ScrollToTopbutton"
import { ProjectView } from "../components/project/ProjectView"
import { useProject } from "../hooks/useContent"
import { usePageMeta } from "../hooks/usePageMeta"
import { projectMeta } from "../../content/meta"

// /projects/:slug. The page itself is ProjectView (pure, also used by the admin preview);
// this wrapper finds the project, sets the page's meta tags and adds the site chrome.
const ProjectPage: React.FC = () => {
  const { slug } = useParams()
  const { project, prev, next } = useProject(slug)
  usePageMeta(project ? projectMeta(project) : null)

  if (!project) return <NotFound />

  // PHASE 5: load the README cache for project.slug here and pass the rendered section as
  // `readme`. With no cache (today) nothing is passed and the section does not exist.
  return (
    <>
      <Navbar />
      <main id="main-content" tabIndex={-1} className="min-h-screen bg-gray-900 focus:outline-none">
        <ProjectView project={project} prev={prev} next={next} />
      </main>
      <Footer />
      <ScrollToTopButton />
    </>
  )
}

export default ProjectPage
