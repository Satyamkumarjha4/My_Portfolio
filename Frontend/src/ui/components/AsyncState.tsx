import type React from "react"

export const EmptyBlock: React.FC<{ message: string }> = ({ message }) => (
  <div className="py-12 text-center text-gray-400">{message}</div>
)
