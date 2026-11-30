"use client"

import type React from "react"

import { useEffect, useRef, useState } from "react"
import { motion } from "framer-motion"
import { Pause, Play } from "lucide-react"
import TechCard from "./TechCard"
import type { Category, TechStack } from "./TechTypes"
import { useMediaQuery } from "../hooks/useMediaQuery"

interface TechCarouselProps {
  techStacks: TechStack[]
  selectedCategory: Category | "All" | null
}

const TechCarousel: React.FC<TechCarouselProps> = ({ techStacks, selectedCategory }) => {
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)")
  // Hovering a card holds the carousel still while the pointer is on it.
  const [isPaused, setIsPaused] = useState<boolean>(false)
  // The pause / play button (WCAG 2.2.2: moving content needs a way to stop it). People who
  // ask for reduced motion start paused and can press play.
  const [userPaused, setUserPaused] = useState<boolean>(reducedMotion)
  const [hoveredStack, setHoveredStack] = useState<string | null>(null)
  const [isWaitingAtEnd, setIsWaitingAtEnd] = useState<boolean>(false)
  const carouselRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (reducedMotion) setUserPaused(true)
  }, [reducedMotion])

  // Filter tech stacks based on selected category
  const filteredTechStacks =
    selectedCategory && selectedCategory !== "All"
      ? techStacks.filter((tech) => tech.category === selectedCategory)
      : techStacks

  // Effect for automatic scrolling
  useEffect(() => {
    if (!isPaused && !userPaused && carouselRef.current) {
      const scrollInterval = setInterval(() => {
        if (carouselRef.current) {
          const scrollWidth = carouselRef.current.scrollWidth
          const clientWidth = carouselRef.current.clientWidth
          const scrollLeft = carouselRef.current.scrollLeft

          // If we've scrolled to the end
          if (scrollLeft + clientWidth >= scrollWidth - 10) {
            // If not already waiting at the end, start waiting
            if (!isWaitingAtEnd) {
              setIsWaitingAtEnd(true)
              
              // After 3 seconds, reset to the beginning
              setTimeout(() => {
                if (carouselRef.current) {
                  carouselRef.current.scrollLeft = 0
                }
                setIsWaitingAtEnd(false)
              }, 2000)
            }
          } else if (!isWaitingAtEnd) {
            // Continue scrolling if not waiting
            carouselRef.current.scrollLeft += 1
          }
        }
      }, 20)

      return () => clearInterval(scrollInterval)
    }
  }, [isPaused, userPaused, isWaitingAtEnd])

  return (
    <motion.div
      className="relative overflow-hidden py-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      <div className="mx-20 mb-2 flex justify-end">
        <button
          type="button"
          onClick={() => setUserPaused((v) => !v)}
          className="inline-flex items-center gap-2 rounded-full border border-gray-600 bg-gray-800 px-3 py-1.5 text-sm text-gray-200 hover:bg-gray-700"
        >
          {userPaused ? <Play className="h-4 w-4" aria-hidden="true" /> : <Pause className="h-4 w-4" aria-hidden="true" />}
          {userPaused ? "Play carousel" : "Pause carousel"}
        </button>
      </div>
      <div
        ref={carouselRef}
        className="flex space-x-6 overflow-x-auto pb-4 scrollbar-hide mx-20"
        style={{ scrollBehavior: reducedMotion ? "auto" : "smooth" }}
      >
        {filteredTechStacks.map((tech, index) => (
          <TechCard
            key={`${tech.name}-${index}`}
            tech={tech}
            isHovered={hoveredStack === tech.name}
            onMouseEnter={() => {
              setIsPaused(true)
              setHoveredStack(tech.name)
            }}
            onMouseLeave={() => {
              setIsPaused(false)
              setHoveredStack(null)
            }}
          />
        ))}
      </div>
    </motion.div>
  )
}

export default TechCarousel
