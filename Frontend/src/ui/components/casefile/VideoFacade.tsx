import type React from "react"
import { useState } from "react"

// A project's demo video. Until the visitor asks for it, this is a plain button drawn by the site:
// no request goes to YouTube or Google (no thumbnail, no script). The click puts in the player
// from youtube-nocookie.com, which the CSP's frame-src allows and nothing else.
const VideoFacade: React.FC<{ youtubeId: string; title: string }> = ({ youtubeId, title }) => {
  const [playing, setPlaying] = useState(false)
  if (!/^[A-Za-z0-9_-]{11}$/.test(youtubeId)) return null

  return (
    <figure className="m-0 max-w-[720px]">
      <div className="relative aspect-video border border-file-paper-edge bg-file-paper-back">
        {playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0`}
            title={title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 size-full border-0"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="absolute inset-0 flex size-full flex-col items-center justify-center gap-3 text-file-ink"
          >
            <span aria-hidden="true" className="flex size-16 items-center justify-center rounded-full bg-file-ink text-file-paper">
              <svg viewBox="0 0 16 16" className="ml-1 size-6" fill="currentColor">
                <path d="M4 2.5v11l9-5.5z" />
              </svg>
            </span>
            <span className="text-base font-semibold">Play the demo: {title}</span>
            <span className="font-mono text-xs text-file-muted">Loads the player from YouTube</span>
          </button>
        )}
      </div>
    </figure>
  )
}

export default VideoFacade
