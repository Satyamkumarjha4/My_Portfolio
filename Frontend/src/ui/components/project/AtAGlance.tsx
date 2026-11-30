import type React from "react"
import type { GlanceRow } from "./labels"
import { StackChips } from "./StackChips"

interface Props {
  rows: readonly GlanceRow[]
  techStack: readonly string[]
}

export const AtAGlance: React.FC<Props> = ({ rows, techStack }) => (
  <section id="at-a-glance" aria-label="At a glance" className="scroll-mt-24 rounded-xl border border-gray-700 bg-gray-800/60 p-5">
    <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {rows.map((row) => (
        <div key={row.label}>
          <dt className="text-xs font-semibold uppercase tracking-wider text-gray-400">{row.label}</dt>
          <dd className="mt-1 text-gray-100">{row.value}</dd>
        </div>
      ))}
      {techStack.length > 0 && (
        <div className="sm:col-span-2">
          <dt className="text-xs font-semibold uppercase tracking-wider text-gray-400">Stack</dt>
          <dd className="mt-2">
            <StackChips items={techStack} />
          </dd>
        </div>
      )}
    </dl>
  </section>
)
