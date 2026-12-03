import { useMemo, useState } from "react"
import { m } from "framer-motion"
import TechCarousel from "./TechCarousel"
import type { Category } from "./TechTypes"
import { useContent } from "../hooks/useContent"

// Tech stack data with categories, icons, and proficiency levels


// Component for the tech stack section
export default function Techrow() {
  const [selectedCategory, setSelectedCategory] = useState<Category | "All">("All")
  const techStacks = useContent("techStacks")

  // Get unique categories
  const categories: (Category | "All")[] = useMemo(
    () => ["All", ...Array.from(new Set(techStacks.map((tech) => tech.category)))],
    [techStacks]
  )

  // Define category colors for filter buttons
  const getCategoryButtonClass = (category: Category | "All") => {
    if (category === "All") {
      return selectedCategory === "All"
        ? "bg-gray-800 text-white border-gray-600"
        : "bg-gray-700 text-gray-300 border-gray-600 hover:bg-gray-600"
    }

    switch (category) {
      case "Languages":
        return selectedCategory === category
          ? "bg-blue-700 text-white border-blue-500"
          : "bg-blue-900/30 text-blue-300 border-blue-800 hover:bg-blue-800/50"
      case "AI / agents":
        return selectedCategory === category
          ? "bg-purple-700 text-white border-purple-500"
          : "bg-purple-900/30 text-purple-300 border-purple-800 hover:bg-purple-800/50"
      case "ML / vision":
        return selectedCategory === category
          ? "bg-yellow-700 text-white border-yellow-500"
          : "bg-yellow-900/30 text-yellow-300 border-yellow-800 hover:bg-yellow-800/50"
      case "Backend":
        return selectedCategory === category
          ? "bg-green-700 text-white border-green-500"
          : "bg-green-900/30 text-green-300 border-green-800 hover:bg-green-800/50"
      case "Data":
        return selectedCategory === category
          ? "bg-red-700 text-white border-red-500"
          : "bg-red-900/30 text-red-300 border-red-800 hover:bg-red-800/50"
      case "Frontend":
        return selectedCategory === category
          ? "bg-sky-700 text-white border-sky-500"
          : "bg-sky-900/30 text-sky-300 border-sky-800 hover:bg-sky-800/50"
      case "Automation and deploy":
        return selectedCategory === category
          ? "bg-indigo-700 text-white border-indigo-500"
          : "bg-indigo-900/30 text-indigo-300 border-indigo-800 hover:bg-indigo-800/50"
      default:
        return selectedCategory === category
          ? "bg-gray-800 text-white border-gray-400"
          : "bg-gray-700 text-gray-300 border-gray-600 hover:bg-gray-600"
    }
  }

  return (
    <div className="mx-auto w-full p-4 pb-16 pt-10">
      {/* Tech Stack Filter Buttons */}
      <m.div
        className="flex flex-wrap justify-center items-center gap-4 mb-6"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.2 }}
      >
        {categories.map((category) => (
          <m.button
            key={category}
            className={`px-4 py-2 rounded-full text-sm font-medium border ${getCategoryButtonClass(category)} shadow-md transition-all duration-300`}
            onClick={() => setSelectedCategory(category)}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            {category}
          </m.button>
        ))}
      </m.div>

      {/* Tech Stack Carousel */}
      {techStacks.length > 0 && (
        <TechCarousel techStacks={techStacks} selectedCategory={selectedCategory} />
      )}
    </div>
  )
}
