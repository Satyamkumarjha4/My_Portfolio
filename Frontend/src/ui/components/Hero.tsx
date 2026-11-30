import type React from "react"
import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import Window from "./Window"
import ProfileImage from "./ProfileImage"
import SectionLink from "./SectionLink"

const TITLES = [
  "AI Enthusiast",
  "ML Engineer",
  "Full-Stack Developer",
  "Data Analyst",
  "Problem Solver",
  "React Developer",
  "Software Engineer",
  "Tech Explorer",
  "Python Developer",
]

const Hero: React.FC = () => {
  const [displayText, setDisplayText] = useState("")
  const [titleIndex, setTitleIndex] = useState(0)
  const [isDeleting, setIsDeleting] = useState(false)
  const [showWindow, setShowWindow] = useState(true)

  // One timer per tick, driven by derived state. No setState inside updaters.
  useEffect(() => {
    const current = TITLES[titleIndex]
    const finishedTyping = !isDeleting && displayText === current
    const finishedDeleting = isDeleting && displayText === ""
    const delay = finishedTyping ? 750 : isDeleting ? 50 : 100

    const timer = setTimeout(() => {
      if (finishedTyping) setIsDeleting(true)
      else if (finishedDeleting) {
        setIsDeleting(false)
        setTitleIndex((i) => (i + 1) % TITLES.length)
      } else {
        setDisplayText(isDeleting ? displayText.slice(0, -1) : current.slice(0, displayText.length + 1))
      }
    }, delay)
    return () => clearTimeout(timer)
  }, [displayText, isDeleting, titleIndex])

  const toggleDisplay = () => {
    setShowWindow((prev) => !prev)
  }

  return (
    <>
      <div className="w-full min-h-[calc(100svh-var(--header-h))] flex flex-col md:flex-row bg-gray-900">
        {/* Left Section: Text Content */}
        <motion.div
          className="md:w-1/2 w-full text-white flex items-center justify-center px-6 py-16"
          initial={{ x: -50 }}
          animate={{ x: 0 }}
          transition={{ duration: 0.5 }}
        >
          {/* Text Content */}
          <div className="max-w-3xl">
            {/* The name is the largest text on the page: it is visible from the first paint (it only
                slides up, never fades in) so the entrance animation does not delay the LCP. */}
            <motion.h1
              tabIndex={-1}
              data-section-heading
              className="text-5xl md:text-7xl font-bold mb-6 leading-tight focus:outline-none"
              initial={{ y: 20 }}
              animate={{ y: 0 }}
              transition={{ duration: 0.5 }}
            >
              Hi, I'm <br />
              <span className="text-indigo-500">Satyam Kumar Jha</span>
            </motion.h1>
            {/* A styled line, not a heading: the page has one h1 and one h2 per section. */}
            <motion.p
              className="text-3xl md:text-4xl font-semibold mb-4 min-h-[4.75rem] md:min-h-[5.5rem]"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.4 }}
            >
              I'm not just a
              {/* Typed title on its own line: long titles no longer jump between lines (CLS) */}
              <br />
              {/* The typed text changes every few ms: hide it from screen readers and give them the full list once */}
              <span className="sr-only">{TITLES.join(", ")}</span>
              <span aria-hidden="true" className="text-indigo-400 font-bold whitespace-nowrap">
                {displayText}
                <span className="animate-pulse">|</span>
              </span>
            </motion.p>
            <motion.p
              className="text-lg md:text-xl text-gray-300"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.6 }}
            >
              A driven Computer Science & Engineering student specializing in AI/ML and full-stack development. Skilled
              in Python, SQL, React, Express, TypeScript and building intelligent systems using Machine Learning and
              Deep Learning. Passionate about data-driven problem solving and scalable solutions. Adept at database
              management and frontend applications, with a hands-on approach to learning, experimenting, and innovating with
              emerging technologies.
            </motion.p>
            <motion.div
              className="flex flex-col md:flex-row gap-4 mt-8"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.8 }}
            >
              <SectionLink
                id="contact"
                className="mt-6 inline-block text-center bg-indigo-500 text-white px-6 py-3 rounded-full hover:bg-indigo-600 transition duration-300 hover:scale-105 active:scale-95"
              >
                Get in Touch
              </SectionLink>
              <SectionLink
                id="projects"
                className="mt-6 inline-block text-center bg-indigo-500 text-white px-6 py-3 rounded-full hover:bg-indigo-600 transition duration-300 hover:scale-105 active:scale-95"
              >
                View Projects
              </SectionLink>
            </motion.div>
          </div>
        </motion.div>

        {/* Right Section: Window/Profile Image Toggle */}
        <motion.div
          className="md:w-1/2 w-full text-white flex items-center justify-center px-6 py-16 bg-gray-900"
          initial={{ opacity: 0, x: 50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="relative w-full h-96">
            {/* Keyboard/screen-reader equivalent of clicking the panel. Hidden until focused. */}
            <button
              type="button"
              onClick={toggleDisplay}
              className="sr-only focus:not-sr-only focus:absolute focus:right-2 focus:top-2 focus:z-10 focus:rounded-md focus:bg-indigo-600 focus:px-3 focus:py-1 focus:text-sm focus:text-white"
            >
              {showWindow ? "Show profile photo" : "Show code window"}
            </button>
            <AnimatePresence mode="wait">
              {showWindow ? (
                <motion.div
                  key="window"
                  className="absolute top-0 w-full h-full cursor-pointer"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.5 }}
                  onClick={toggleDisplay}
                  title="Click to switch between the code window and my photo"
                  whileHover={{
                    scale: 1.02,
                  }}
                >
                  
                  <Window />
                </motion.div>
              ) : (
                <motion.div
                  key="profile"
                  className="absolute top-0 w-full h-full flex items-center justify-center cursor-pointer"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.5 }}
                  onClick={toggleDisplay}
                  title="Click to switch between the code window and my photo"
                  whileHover={{
                    scale: 1.02,
                  }}
                >
                  
                  <ProfileImage />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </>
  )
}

export default Hero
