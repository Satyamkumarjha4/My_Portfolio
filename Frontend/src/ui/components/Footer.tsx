"use client"

import type React from "react"
import { FileDown, Github, Linkedin, Mail, Phone } from "lucide-react"
import { motion } from "framer-motion"
import { Link } from "react-router-dom"
import { site } from "../../config/site"

const MotionLink = motion.create(Link)

const Footer: React.FC = () => {
  const currentYear = new Date().getFullYear()

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.2,
      },
    },
  }

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: { duration: 0.5 },
    },
  }

  const socialIconVariants = {
    hover: {
      scale: 1.2,
      rotate: 5,
      transition: { duration: 0.3 },
    },
    tap: { scale: 0.9 },
  }

  const linkVariants = {
    hover: {
      x: 5,
      color: "#818cf8",
      transition: { duration: 0.2 },
    },
  }

  return (
    <motion.footer
      id="contact"
      className="w-full bg-gray-900 text-white py-8 md:py-12 px-4 md:px-6"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.1 }}
      variants={containerVariants}
    >
      <div className="w-full max-w-6xl mx-auto">
        {/* Top section with columns */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 md:gap-8 mb-8 md:mb-12 border-y border-gray-800 py-8 md:py-12 px-2">
          {/* About column */}
          <motion.div variants={itemVariants}>
            <h2 className="text-xl md:text-2xl font-bold mb-3 md:mb-4">
              <motion.span
                className="inline-block"
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.3 }}
              >
                Satyam Kumar Jha
              </motion.span>
            </h2>
            <motion.p
              className="text-gray-300 mb-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.4 }}
            >
              <div className="fit-content overflow-hidden text-sm md:text-base">
                Turning ideas into reality through code and innovation. Specializing in AI/ML and full-stack
                development.
              </div>
            </motion.p>
            <motion.div
              className="flex space-x-4 mt-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.5 }}
            >
              <motion.a
                href={site.github.url}
                target="_blank"
                className="text-gray-400 hover:text-indigo-400 transition-colors"
                variants={socialIconVariants}
                whileHover="hover"
                whileTap="tap"
                rel="noreferrer"
              >
                <Github size={24} className="md:w-[30px] md:h-[30px]" />
                <span className="sr-only">GitHub</span>
              </motion.a>
              <motion.a
                href={site.linkedin.url}
                target="_blank"
                className="text-gray-400 hover:text-indigo-400 transition-colors"
                variants={socialIconVariants}
                whileHover="hover"
                whileTap="tap"
                rel="noreferrer"
              >
                <Linkedin size={24} className="md:w-[30px] md:h-[30px]" />
                <span className="sr-only">LinkedIn</span>
              </motion.a>
              <motion.a
                href={`mailto:${site.email}`}
                className="text-gray-400 hover:text-indigo-400 transition-colors"
                variants={socialIconVariants}
                whileHover="hover"
                whileTap="tap"
              >
                <Mail size={24} className="md:w-[30px] md:h-[30px]" />
                <span className="sr-only">Email</span>
              </motion.a>
            </motion.div>
          </motion.div>

          {/* Quick links */}
          <motion.div variants={itemVariants}>
            <h2 className="text-lg md:text-xl font-semibold mb-3 md:mb-4">Quick Links</h2>
            <ul className="space-y-2">
              {["Home", "About", "Projects", "Info"].map((item, index) => (
                <motion.li
                    key={item}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: 0.1 * index }}
                  >
                    <MotionLink
                      to={item === "Home" ? "/" : `/${item.toLowerCase()}`}
                      className="text-gray-300 hover:text-indigo-400 transition-colors flex items-center"
                      variants={linkVariants}
                      whileHover="hover"
                    >
                      <motion.span
                        className="p-1 rounded-md flex items-center"
                        whileHover={{
                          backgroundColor: "rgba(79, 70, 229, 0.1)",
                          transition: { duration: 0.2 },
                        }}
                      >
                        <motion.span
                          className="mr-2"
                          initial={{ opacity: 0, scale: 0 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ duration: 0.3, delay: 0.2 + 0.1 * index }}
                        >
                          →
                        </motion.span>
                        {item}
                      </motion.span>
                    </MotionLink>
                  </motion.li>
              ))}
            </ul>
          </motion.div>

          {/* Contact (the target of /#contact) */}
          <motion.div variants={itemVariants}>
            <h2 className="text-lg md:text-xl font-semibold mb-3 md:mb-4">Get in Touch</h2>
            <ul className="space-y-3 text-gray-300 text-sm md:text-base">
              <li className="flex items-center gap-2">
                <Mail size={18} className="text-indigo-400 shrink-0" aria-hidden="true" />
                <a href={`mailto:${site.email}`} className="hover:text-indigo-400 transition-colors break-all">
                  {site.email}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Phone size={18} className="text-indigo-400 shrink-0" aria-hidden="true" />
                <a href={`tel:${site.phone.tel}`} className="hover:text-indigo-400 transition-colors">
                  {site.phone.display}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Linkedin size={18} className="text-indigo-400 shrink-0" aria-hidden="true" />
                <a
                  href={site.linkedin.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-indigo-400 transition-colors"
                >
                  {site.linkedin.handle}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Github size={18} className="text-indigo-400 shrink-0" aria-hidden="true" />
                <a
                  href={site.github.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-indigo-400 transition-colors"
                >
                  {site.github.handle}
                </a>
              </li>
            </ul>
            <a
              href={site.resumeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center px-5 py-2 bg-gradient-to-r from-indigo-500 to-purple-600 text-white text-sm font-medium rounded-full hover:from-indigo-600 hover:to-purple-700 transition-all duration-300"
            >
              <FileDown className="mr-2" size={18} aria-hidden="true" />
              Download Resume
            </a>
          </motion.div>

          {/* Made Using */}
          <motion.div variants={itemVariants}>
            <h2 className="text-lg md:text-xl font-semibold mb-3 md:mb-4">Made Using</h2>
            <ul className="space-y-2">
              {["React", "TypeScript", "Tailwind CSS", "Framer Motion"].map((tech, index) => (
                <motion.li
                  key={tech}
                  className="text-gray-300 transition-colors flex items-center"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: 0.1 * index }}
                >
                  <motion.span
                    className="p-1 rounded-md flex items-center"
                    whileHover={{
                      scale: 1.05,
                      color: "#818cf8",
                      backgroundColor: "rgba(79, 70, 229, 0.1)",
                      transition: { duration: 0.2 },
                    }}
                  >
                    <motion.span
                      className="mr-2 text-indigo-400"
                      initial={{ opacity: 0, scale: 0 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.3, delay: 0.2 + 0.1 * index }}
                    >
                      •
                    </motion.span>
                    {tech}
                  </motion.span>
                </motion.li>
              ))}
            </ul>
          </motion.div>
        </div>

        {/* Bottom section with copyright */}
        <motion.div
          className="text-center text-gray-400 text-sm"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.6 }}
        >
          <p>© {currentYear} Satyam Kumar Jha. All rights reserved.</p>
          <motion.p
            className="mt-2"
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.5, delay: 0.7 }}
          >
            <motion.span className="inline-flex items-center" whileHover={{ scale: 1.05 }}>
              Built with
              <motion.span
                className="text-red-500 mx-1"
                animate={{
                  scale: [1, 1.2, 1],
                }}
                transition={{
                  repeat: Number.POSITIVE_INFINITY,
                  repeatType: "reverse",
                  duration: 1,
                }}
              >
                ❤
              </motion.span>
              using React & Tailwind CSS
            </motion.span>
          </motion.p>
        </motion.div>
      </div>
    </motion.footer>
  )
}

export default Footer
