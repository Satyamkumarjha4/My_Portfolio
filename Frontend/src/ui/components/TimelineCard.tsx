import type React from "react"
import { useState } from "react"
import { motion } from "framer-motion"
import { CalendarDays } from "lucide-react"
import { isCurrentLabel } from "../../content/derive"
import { TYPE_TOKENS, type TimelineKind } from "./timelineTypes"

// Define the type for a timeline item
export type TimelineItemType = {
  id: string
  title: string
  date: string
  description: string
  type: TimelineKind
  remarks?: string | null
  startDate?: string | null
}

// On a phone the description is cut to three lines; a longer one gets a "More" button.
// (About 48 characters fit on a line at that width.)
export const CLAMP_CHARS = 150

interface TimelineCardProps {
  item: TimelineItemType
  isLeft: boolean
  isMobile?: boolean
}

// One entry. It appears once, the first time it scrolls into view, and stays.
export const TimelineCard: React.FC<TimelineCardProps> = ({ item, isLeft, isMobile = false }) => {
  const [expanded, setExpanded] = useState(false)
  const token = TYPE_TOKENS[item.type]
  const current = isCurrentLabel(item.date)
  const clampable = isMobile && item.description.length > CLAMP_CHARS
  const alignEnd = !isMobile && isLeft
  const hiddenOffset = isMobile ? -30 : isLeft ? 50 : -50

  return (
    <div
      className={`mb-12 flex w-full items-center justify-between ${
        isMobile ? "flex-row pl-8" : isLeft ? "flex-row-reverse" : ""
      }`}
    >
      {/* Spacer for the empty half of the rail (desktop only) */}
      {!isMobile && <div className="order-1 w-5/12" aria-hidden="true" />}

      {/* The dot on the rail: the entry's colour and icon, with a static ring for the current one */}
      <div
        className={`z-20 order-1 flex h-8 w-8 items-center justify-center rounded-full shadow-xl md:h-10 md:w-10 ${token.node} ${
          current ? token.ring : ""
        }`}
      >
        <token.Icon className="h-5 w-5 text-white" aria-hidden="true" />
      </div>

      <motion.article
        className={`order-1 rounded-xl border bg-gray-800 px-4 py-4 shadow-lg md:px-6 md:py-5 ${
          current ? "border-indigo-500/70" : "border-gray-700"
        } ${isMobile ? "ml-4 w-full" : "w-5/12"} ${alignEnd ? "text-right" : "text-left"}`}
        initial={{ opacity: 0, x: hiddenOffset, y: 20 }}
        whileInView={{ opacity: 1, x: 0, y: 0 }}
        viewport={{ once: true, margin: "0px 0px -10% 0px" }}
        transition={{ type: "spring", stiffness: 100, damping: 15 }}
      >
        <p className={`mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider ${token.text} ${alignEnd ? "justify-end" : ""}`}>
          {token.label}
          {current && (
            <span className="rounded-full bg-indigo-500 px-2 py-0.5 text-[10px] font-bold normal-case tracking-normal text-white">Now</span>
          )}
        </p>
        <h4 className="mb-1 text-lg font-bold text-white md:text-xl">{item.title}</h4>

        <p className={`mb-2 flex items-center text-xs text-gray-300 md:mb-3 md:text-sm ${alignEnd ? "justify-end" : ""}`}>
          <CalendarDays className={`h-3 w-3 text-indigo-400 md:h-4 md:w-4 ${alignEnd ? "order-2 ml-2" : "mr-2"}`} aria-hidden="true" />
          {item.date}
        </p>

        <p
          id={`timeline-${item.id}-text`}
          className={`text-xs leading-relaxed tracking-wide text-gray-300 md:text-sm ${clampable && !expanded ? "line-clamp-3" : ""}`}
        >
          {item.description}
        </p>
        {clampable && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            aria-controls={`timeline-${item.id}-text`}
            className="mt-1 text-xs font-semibold text-indigo-400 hover:text-indigo-300"
          >
            {expanded ? "Less" : "More"}
          </button>
        )}

        {item.remarks && (
          <p
            className={`mt-2 inline-block rounded-full border px-3 py-1 text-xs font-medium md:mt-3 ${token.badge}`}
          >
            {item.remarks}
          </p>
        )}
      </motion.article>
    </div>
  )
}
