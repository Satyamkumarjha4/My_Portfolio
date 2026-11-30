import type React from "react"
import type { Project } from "../../../content/schema"

export const StackTable: React.FC<{ rows: NonNullable<Project["stackDetails"]> }> = ({ rows }) => (
  <div className="overflow-x-auto rounded-xl border border-gray-700">
    <table className="w-full text-left text-sm">
      <thead className="bg-gray-800 text-gray-300">
        <tr>
          <th scope="col" className="px-4 py-3 font-semibold">Technology</th>
          <th scope="col" className="px-4 py-3 font-semibold">Used for</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-700">
        {rows.map((row, i) => (
          <tr key={i} className="bg-gray-800/40">
            <th scope="row" className="whitespace-nowrap px-4 py-3 font-medium text-gray-100">{row.name}</th>
            <td className="px-4 py-3 text-gray-300">{row.purpose}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)
