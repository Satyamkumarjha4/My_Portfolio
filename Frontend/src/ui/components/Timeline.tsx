import type React from "react"
import { useMemo, useState } from "react"
import { motion } from "framer-motion"
import { TimelineCard, type TimelineItemType } from "./TimelineCard"
import { FilterChips, type Chip } from "./FilterChips"
import { TYPE_ORDER, TYPE_TOKENS, type TimelineKind } from "./timelineTypes"
import { useContent } from "../hooks/useContent"
import { useMediaQuery } from "../hooks/useMediaQuery"
import { EmptyBlock } from "./AsyncState"
import { sortTimeline } from "../../content/sort"

const titleVariants = {
  hidden: { opacity: 0, y: -20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, delay: 0.2 } },
}

interface TimelineProps {
  items?: TimelineItemType[]
  title?: string
  className?: string
  // Level of the block's own heading (3 when it sits under a section's h2).
  headingLevel?: 2 | 3
}

const TypeChipIcon: React.FC<{ kind: TimelineKind }> = ({ kind }) => {
  const { Icon, text } = TYPE_TOKENS[kind]
  return <Icon className={`h-4 w-4 ${text}`} aria-hidden="true" />
}

const Timeline: React.FC<TimelineProps> = ({
  items,
  title = "Academic & Professional Timeline",
  className = "",
  headingLevel = 2,
}) => {
  const Heading = headingLevel === 3 ? motion.h3 : motion.h2
  const content = useContent("timeline") // already sorted (content/sort.ts)
  const [filter, setFilter] = useState<"all" | TimelineKind>("all")
  const isMobile = useMediaQuery("(max-width: 759px)")

  const sortedItems: TimelineItemType[] = useMemo(() => (items ? sortTimeline(items) : content), [items, content])
  const visible = filter === "all" ? sortedItems : sortedItems.filter((i) => i.type === filter)

  const chips: Chip[] = [
    { id: "all", label: "All", count: sortedItems.length },
    ...TYPE_ORDER.map((kind) => ({
      id: kind,
      label: TYPE_TOKENS[kind].chip,
      count: sortedItems.filter((i) => i.type === kind).length,
      icon: <TypeChipIcon kind={kind} />,
    })),
  ]
  const status = filter === "all" ? `Showing all ${visible.length} entries` : `Showing ${visible.length} ${TYPE_TOKENS[filter].plural}`

  const empty = sortedItems.length === 0 ? <EmptyBlock message="No timeline entries yet." /> : null

  return (
    <div className="w-full bg-gray-900 py-16" id="timeline">
      <div className={`container mx-auto ${className}`}>
        <motion.div
          className="text-center mb-10"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
        >
          <Heading
            className="text-3xl md:text-5xl font-bold text-white relative inline-block"
            variants={titleVariants}
          >
            {title}
          </Heading>
          <motion.span
            className="block h-1 w-20 bg-indigo-500 mx-auto mt-4 rounded-full"
            initial={{ width: 0, opacity: 0 }}
            whileInView={{ width: 80, opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            viewport={{ once: true }}
          />
          <motion.p
            className="text-gray-300 mt-4 max-w-2xl mx-auto px-4"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.6 }}
            viewport={{ once: true }}
          >
            My educational journey and professional experiences that have shaped my career path
          </motion.p>
        </motion.div>

        {!empty && (
          <FilterChips label="Filter the timeline" chips={chips} value={filter} onChange={(id) => setFilter(id as "all" | TimelineKind)} status={status} className="mb-12" />
        )}

        <div className="relative overflow-hidden p-4 md:p-10">
          {empty}
          {!empty && (
            <>
              {/* The rail: a plain line, down the left on a phone and the middle otherwise */}
              <div
                aria-hidden="true"
                className={`absolute top-0 h-full w-px bg-gray-700 ${isMobile ? "left-16" : "left-1/2 -translate-x-1/2"}`}
              />
              <ol>
                {visible.map((item, index) => (
                  <li key={item.id} data-timeline-card>
                    <TimelineCard item={item} isLeft={isMobile ? false : index % 2 === 0} isMobile={isMobile} />
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default Timeline
