

// Define TypeScript interfaces for our data structures
export interface TechStack {
    name: string
    category: Category
    iconName: string // Icon can be a string or a React component
    proficiency: number
    description: string
  }
    
  // Use literal types for categories to ensure type safety
  export type Category = 
  | "Languages"
  | "Frontend"
  | "Python_Frameworks"
  | "Databases"
  | "Data_Science"
  | "Tools"
    
  // Get icon color based on category
  export const getCategoryIconColor = (category: Category): string => {
    switch (category) {
      case "Languages":
        return "text-blue-500"
      case "Frontend":
        return "text-purple-500"
      case "Python_Frameworks":
        return "text-green-500"
      case "Databases":
        return "text-red-500"
      case "Data_Science":
        return "text-yellow-500"
      case "Tools":
        return "text-indigo-500"
      default:
        return "text-gray-500"
    }
  }