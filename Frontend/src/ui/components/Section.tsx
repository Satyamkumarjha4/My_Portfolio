import type React from "react"
import { motion } from "framer-motion"

interface Props {
  id: string
  title: string
  subtitle?: string
  className?: string
  children: React.ReactNode
}

// One block of the home page: a landmark named by its heading, which can take focus (the nav
// moves it there after a tab click) and fades in once as it scrolls into view.
// The room the fixed header takes is html's scroll-padding-top (index.css), which scrollIntoView and
// #fragment jumps both honour; a scroll margin here would add to it.
// The reveal is a 300 ms fade and 16 px rise; with reduced motion the rise is skipped
// (<MotionConfig reducedMotion="user"> in App). The trigger is "any part visible" with a
// margin, because a tall section can never be 15% on screen at once on a phone.
export const Section: React.FC<Props> = ({ id, title, subtitle, className = "", children }) => (
  <motion.section
    id={id}
    aria-labelledby={`${id}-heading`}
    className={`bg-gray-900 ${className}`}
    initial={{ opacity: 0, y: 16 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: "0px 0px -10% 0px" }}
    transition={{ duration: 0.3 }}
  >
    <div className="mx-auto max-w-6xl px-6 pt-16 text-center">
      <h2
        id={`${id}-heading`}
        tabIndex={-1}
        data-section-heading
        className="text-4xl font-bold text-white focus:outline-none md:text-5xl"
      >
        {title}
      </h2>
      <span className="mx-auto mt-4 block h-1 w-20 rounded-full bg-indigo-500" aria-hidden="true" />
      {subtitle && <p className="mx-auto mt-4 max-w-3xl text-gray-400">{subtitle}</p>}
    </div>
    {children}
  </motion.section>
)

export default Section
