import type { TECH_CATEGORIES } from "../../content/enums"

// Define TypeScript interfaces for our data structures
export interface TechStack {
    name: string
    category: Category
    iconName: string // Icon can be a string or a React component
    proficiency?: number
    description?: string
  }

  // Use literal types for categories to ensure type safety
  export type Category = (typeof TECH_CATEGORIES)[number]

  // Get icon color based on category
  export const getCategoryIconColor = (category: Category): string => {
    switch (category) {
      case "Languages":
        return "text-blue-500"
      case "AI / agents":
        return "text-purple-500"
      case "ML / vision":
        return "text-yellow-500"
      case "Backend":
        return "text-green-500"
      case "Data":
        return "text-red-500"
      case "Frontend":
        return "text-sky-500"
      case "Automation and deploy":
        return "text-indigo-500"
      default:
        return "text-gray-500"
    }
  }
