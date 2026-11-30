import type React from "react"
import { useMemo, useState } from "react"
import { ChevronDown, ChevronUp, Filter } from "lucide-react"
import AchievementCard from "./AchievementCards"
import { CATEGORY_LABEL, CATEGORY_ORDER, type AchievementCategory } from "./achievementTypes"
import { FilterChips, type Chip } from "./FilterChips"
import { useContent } from "../hooks/useContent"
import { EmptyBlock } from "./AsyncState"

// Cards shown before "Show all".
export const INITIAL_COUNT = 6
// Featured achievements pinned above the grid.
export const MAX_FEATURED = 3

interface AchievementGridProps {
  title?: string
  subtitle?: string
  // Level of the block's own heading (3 when it sits under a section's h2).
  headingLevel?: 2 | 3
}

const AchievementGrid: React.FC<AchievementGridProps> = ({
  title = "My Certifications & Achievements",
  subtitle = "A showcase of my professional accomplishments and milestones",
  headingLevel = 2,
}) => {
  const Heading = headingLevel === 3 ? "h3" : "h2"
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest")
  const [category, setCategory] = useState<"all" | AchievementCategory>("all")
  const [showAll, setShowAll] = useState(false)
  const data = useContent("achievements")

  // Featured achievements are pinned in their own row (up to three) and are not repeated in the
  // grid, so the filter chips and their counts describe the grid.
  const featured = useMemo(() => data.filter((a) => a.featured).slice(0, MAX_FEATURED), [data])
  const rest = useMemo(() => data.filter((a) => !featured.includes(a)), [data, featured])

  const chips: Chip[] = [
    { id: "all", label: "All", count: rest.length },
    ...CATEGORY_ORDER.map((c) => ({ id: c, label: CATEGORY_LABEL[c].chip, count: rest.filter((a) => a.category === c).length })),
  ]

  const shown = useMemo(() => {
    const direction = sortOrder === "newest" ? -1 : 1
    return rest
      .filter((a) => category === "all" || a.category === category)
      .sort((a, b) => direction * (new Date(a.date).getTime() - new Date(b.date).getTime()))
  }, [rest, category, sortOrder])

  const cards = showAll ? shown : shown.slice(0, INITIAL_COUNT)
  const status = category === "all" ? `Showing ${cards.length} of ${shown.length} achievements` : `Showing ${cards.length} of ${shown.length} ${CATEGORY_LABEL[category].plural}`

  return (
    <div className="w-full bg-gradient-to-b from-gray-900 to-indigo-900/20 py-16" id="achievements">
      <div className="container mx-auto px-6">
        <div className="mb-10 text-center">
          <Heading className="mb-4 text-3xl font-bold text-white md:text-5xl">{title}</Heading>
          <p className="text-lg text-gray-300">{subtitle}</p>
          <span className="mx-auto mt-4 block h-1 w-20 rounded-full bg-indigo-500" aria-hidden="true" />
        </div>

        {data.length === 0 && <EmptyBlock message="No achievements yet." />}

        {featured.length > 0 && (
          <div className="mb-12">
            <h4 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-400">Featured</h4>
            <ul className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {featured.map((a) => (
                <li key={a.id}>
                  <AchievementCard achievement={a} featured />
                </li>
              ))}
            </ul>
          </div>
        )}

        {rest.length > 0 && (
          <>
            <div className="mb-8 flex flex-col items-center gap-4 md:flex-row md:justify-between">
              <FilterChips
                label="Filter achievements by category"
                chips={chips}
                value={category}
                onChange={(id) => {
                  setCategory(id as "all" | AchievementCategory)
                  setShowAll(false)
                }}
                status={status}
              />
              <button
                type="button"
                className="flex items-center gap-2 rounded-full border border-transparent bg-gray-800 px-6 py-3 text-white transition duration-300 hover:border-indigo-500/20 hover:bg-gray-700"
                onClick={() => setSortOrder(sortOrder === "newest" ? "oldest" : "newest")}
              >
                <Filter className="h-4 w-4" aria-hidden="true" />
                Sort by: {sortOrder === "newest" ? "Newest First" : "Oldest First"}
                {sortOrder === "newest" ? <ChevronDown className="ml-2 h-4 w-4" aria-hidden="true" /> : <ChevronUp className="ml-2 h-4 w-4" aria-hidden="true" />}
              </button>
            </div>

            <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {cards.map((a) => (
                <li key={a.id}>
                  <AchievementCard achievement={a} />
                </li>
              ))}
            </ul>

            {shown.length > INITIAL_COUNT && (
              <div className="mt-8 text-center">
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  aria-expanded={showAll}
                  className="rounded-full border border-gray-600 bg-gray-800 px-6 py-3 text-sm font-medium text-white hover:bg-gray-700"
                >
                  {showAll ? "Show fewer" : `Show all ${shown.length}`}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default AchievementGrid
