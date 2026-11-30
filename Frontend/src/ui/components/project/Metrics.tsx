import type React from "react"
import type { Project } from "../../../content/schema"

export const Metrics: React.FC<{ metrics: NonNullable<Project["metrics"]> }> = ({ metrics }) => (
  <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {metrics.map((m, i) => (
      <li key={i} className="rounded-xl border border-gray-700 bg-gray-800/60 p-5">
        <p className="text-3xl font-bold text-indigo-300">{m.value}</p>
        <p className="mt-1 text-gray-100">{m.label}</p>
        {m.context && <p className="mt-1 text-sm text-gray-400">{m.context}</p>}
      </li>
    ))}
  </ul>
)
