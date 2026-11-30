import type React from "react"
import { ExternalLink, FileDown, Github, Linkedin, Mail, Phone } from "lucide-react"
import { site } from "../../config/site"
import { NAV_SECTIONS, PAGE_END_ID } from "../../config/sections"
import SectionLink from "./SectionLink"

// The "Contact" section of the home page (the target of /#contact), and the footer of every page.
const Footer: React.FC = () => {
  const currentYear = new Date().getFullYear()
  const social = "text-gray-400 transition-colors hover:text-indigo-400"
  const link = "transition-colors hover:text-indigo-400"

  return (
    <footer
      id="contact"
      aria-labelledby="contact-heading"
      className="w-full bg-gray-900 px-4 py-8 text-white md:px-6 md:py-12"
    >
      <div className="mx-auto w-full max-w-6xl">
        <div className="mb-8 grid grid-cols-1 gap-6 border-y border-gray-800 px-2 py-8 md:mb-12 md:grid-cols-2 md:gap-8 md:py-12 lg:grid-cols-4">
          {/* Who */}
          <div>
            <p className="mb-3 text-xl font-bold md:mb-4 md:text-2xl">{site.name}</p>
            <p className="mb-4 text-sm text-gray-300 md:text-base">
              Turning ideas into reality through code and innovation. Specializing in AI/ML and full-stack development.
            </p>
            <div className="mt-4 flex space-x-4">
              <a href={site.github.url} target="_blank" rel="noreferrer" className={social}>
                <Github size={28} aria-hidden="true" />
                <span className="sr-only">GitHub</span>
              </a>
              <a href={site.linkedin.url} target="_blank" rel="noreferrer" className={social}>
                <Linkedin size={28} aria-hidden="true" />
                <span className="sr-only">LinkedIn</span>
              </a>
              <a href={`mailto:${site.email}`} className={social}>
                <Mail size={28} aria-hidden="true" />
                <span className="sr-only">Email</span>
              </a>
            </div>
          </div>

          {/* Sections of the home page */}
          <nav aria-label="Footer">
            <h3 className="mb-3 text-lg font-semibold md:mb-4 md:text-xl">Quick Links</h3>
            <ul className="space-y-2">
              {NAV_SECTIONS.map((s) => (
                <li key={s.id}>
                  <SectionLink id={s.id} className="flex items-center text-gray-300 transition-colors hover:text-indigo-400">
                    <span className="mr-2 text-indigo-400" aria-hidden="true">→</span>
                    {s.label}
                  </SectionLink>
                </li>
              ))}
            </ul>
          </nav>

          {/* Contact details: the heading is what a tab click on "Contact" focuses */}
          <div>
            <h2 id="contact-heading" tabIndex={-1} data-section-heading className="mb-3 text-lg font-semibold focus:outline-none md:mb-4 md:text-xl">
              Get in Touch
            </h2>
            <ul className="space-y-3 text-sm text-gray-300 md:text-base">
              <li className="flex items-center gap-2">
                <Mail size={18} className="shrink-0 text-indigo-400" aria-hidden="true" />
                <a href={`mailto:${site.email}`} className={`${link} break-all`}>
                  {site.email}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Phone size={18} className="shrink-0 text-indigo-400" aria-hidden="true" />
                <a href={`tel:${site.phone.tel}`} className={link}>
                  {site.phone.display}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Linkedin size={18} className="shrink-0 text-indigo-400" aria-hidden="true" />
                <a href={site.linkedin.url} target="_blank" rel="noopener noreferrer" className={link}>
                  {site.linkedin.handle}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Github size={18} className="shrink-0 text-indigo-400" aria-hidden="true" />
                <a href={site.github.url} target="_blank" rel="noopener noreferrer" className={link}>
                  {site.github.handle}
                </a>
              </li>
            </ul>
            <a
              href={site.resumeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center rounded-full bg-gradient-to-r from-indigo-500 to-purple-600 px-5 py-2 text-sm font-medium text-white transition-all duration-300 hover:from-indigo-600 hover:to-purple-700"
            >
              <FileDown className="mr-2" size={18} aria-hidden="true" />
              Download Resume
            </a>
          </div>

          {/* About this site */}
          <div>
            <h3 className="mb-3 text-lg font-semibold md:mb-4 md:text-xl">About this site</h3>
            <p className="text-sm text-gray-300 md:text-base">
              React 19, TypeScript, Tailwind CSS and Framer Motion. Content in JSON, deployed on Vercel.
            </p>
            <a
              href={site.github.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1 text-sm text-gray-300 transition-colors hover:text-indigo-400 md:text-base"
            >
              Source code
              <ExternalLink size={14} aria-hidden="true" />
            </a>
            <p className="mt-3 text-sm text-gray-400">Last updated {__BUILD_DATE__}</p>
          </div>
        </div>

        <p className="text-center text-sm text-gray-400">© {currentYear} {site.name}. All rights reserved.</p>
      </div>
      {/* The last thing on the page: the nav selects "Contact" while this is on screen. */}
      <div id={PAGE_END_ID} aria-hidden="true" className="h-px" />
    </footer>
  )
}

export default Footer
