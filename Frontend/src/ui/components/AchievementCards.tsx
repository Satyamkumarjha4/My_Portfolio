import type React from "react"
import { useState } from "react"
import { ExternalLink, Star } from "lucide-react"
import { issuerInitials } from "../../content/derive"
import type { Achievement } from "../../content/schema"
import { safeUrl } from "../utils/safeUrl"
import { CATEGORY_LABEL, formatMonthYear } from "./achievementTypes"
import { ImageLightbox } from "./ImageLightbox"

// The overview is cut to two lines; a longer one gets a "More" button.
// (About 50 characters fit on a line in a card.)
export const CLAMP_CHARS = 100

// Where a picture would go when an achievement has no thumbnail: the issuer's initials, or a
// category icon when nobody issued it.
const IssuerTile: React.FC<{ achievement: Achievement; className: string }> = ({ achievement, className }) => {
  const initials = achievement.issuer ? issuerInitials(achievement.issuer) : ""
  const { Icon } = CATEGORY_LABEL[achievement.category]
  return (
    <div className={`flex items-center justify-center bg-gradient-to-br from-gray-700 to-gray-800 ${className}`} aria-hidden="true">
      {initials ? (
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-500/20 text-2xl font-bold text-indigo-300">{initials}</span>
      ) : (
        <Icon className="h-12 w-12 text-indigo-300" />
      )}
    </div>
  )
}

interface Props {
  achievement: Achievement
  // A featured card lays the picture beside the text on wide screens.
  featured?: boolean
}

const AchievementCard: React.FC<Props> = ({ achievement, featured = false }) => {
  const [expanded, setExpanded] = useState(false)
  const [zoomed, setZoomed] = useState(false)
  const { title, issuer, overview, image, credentialUrl } = achievement
  const clampable = overview.length > CLAMP_CHARS
  const textId = `achievement-${achievement.id}-text`
  const media = featured ? "md:w-2/5 md:aspect-auto" : ""

  return (
    <article
      className={`flex h-full overflow-hidden rounded-lg border bg-gray-800 shadow-md ${
        featured ? "flex-col border-indigo-500/40 md:flex-row" : "flex-col border-gray-700 hover:border-indigo-500/30"
      }`}
    >
      {image ? (
        <button
          type="button"
          onClick={() => setZoomed(true)}
          aria-label={`Enlarge the picture for ${title}`}
          className={`block aspect-video w-full shrink-0 cursor-zoom-in bg-gray-900 ${media}`}
        >
          <img src={safeUrl(image)} alt={`Certificate: ${title}`} width={640} height={360} loading="lazy" decoding="async" className="h-full w-full object-cover object-top" />
        </button>
      ) : (
        <IssuerTile achievement={achievement} className={`aspect-video w-full shrink-0 ${media}`} />
      )}

      <div className="flex flex-1 flex-col p-5">
        <h4 className="flex items-start gap-2 text-lg font-bold leading-snug text-white">
          {featured && <Star className="mt-1 h-4 w-4 shrink-0 fill-amber-400 text-amber-400" aria-label="Featured" />}
          {title}
        </h4>
        <p className="mt-1 text-sm text-gray-400">
          {issuer && <span>{issuer} · </span>}
          <time dateTime={achievement.date.slice(0, 10)}>{formatMonthYear(achievement.date)}</time>
        </p>
        <p id={textId} className={`mt-3 text-sm leading-relaxed text-gray-300 ${clampable && !expanded ? "line-clamp-2" : ""}`}>
          {overview}
        </p>
        {clampable && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            aria-controls={textId}
            className="mt-1 self-start text-sm font-semibold text-indigo-400 hover:text-indigo-300"
          >
            {expanded ? "Less" : "More"}
          </button>
        )}
        {credentialUrl && (
          <a
            href={safeUrl(credentialUrl)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-auto inline-flex items-center gap-2 self-start pt-4 text-sm font-medium text-indigo-400 hover:text-indigo-300"
          >
            View credential
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only"> for {title} (opens in a new tab)</span>
          </a>
        )}
      </div>

      {zoomed && image && (
        <ImageLightbox images={[{ src: image, alt: `Certificate: ${title}` }]} index={0} onIndexChange={() => undefined} onClose={() => setZoomed(false)} />
      )}
    </article>
  )
}

export default AchievementCard
