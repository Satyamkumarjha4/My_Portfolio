import type React from "react"
import { Fragment } from "react"
import { SECTIONS } from "../../config/sections"
import { usePageMeta } from "../hooks/usePageMeta"
import Navbar from "../components/Navbar"
import Hero from "../components/Hero"
import Section from "../components/Section"
import Techrow from "../components/Techrow"
import Timeline from "../components/Timeline"
import AchievementGrid from "../components/AchievementGrid"
import ProjectsSection from "../components/ProjectsSection"
import Footer from "../components/Footer"
import ScrollToTopButton from "../components/ScrollToTopbutton"

// What each section id in config/sections.ts shows. The order on the page is the order of
// that list. "contact" is the footer, which sits outside <main>.
const BLOCKS: Record<string, React.ReactNode> = {
  top: (
    <section id="top" aria-label="Introduction">
      <Hero />
    </section>
  ),
  projects: <ProjectsSection />,
  skills: (
    <Section id="skills" title="My Skills">
      <Techrow />
    </Section>
  ),
  about: (
    <Section id="about" title="About Me">
      <Timeline headingLevel={3} />
      <AchievementGrid headingLevel={3} />
    </Section>
  ),
}

const Home: React.FC = () => {
  usePageMeta("/")
  return (
    <>
      <Navbar />
      <main id="main-content" tabIndex={-1} className="pt-[var(--header-h)] focus:outline-none">
        {SECTIONS.filter((s) => s.id !== "contact").map((s) => (
          <Fragment key={s.id}>{BLOCKS[s.id]}</Fragment>
        ))}
      </main>
      <Footer />
      <ScrollToTopButton />
    </>
  )
}

export default Home
