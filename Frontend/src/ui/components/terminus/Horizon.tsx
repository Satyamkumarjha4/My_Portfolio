import type React from "react"

// The glowing line along the page's bottom edge as it rises off the footer (hooks/useTerminusReveal.ts
// sizes it, places it and draws its curve each frame). Decoration only: hidden from assistive
// technology and from the pointer. Three strokes of one gradient: a wide soft halo, a glow, a core.
const Horizon: React.FC<{ ref: React.Ref<SVGSVGElement> }> = ({ ref }) => {
  return (
    <svg ref={ref} aria-hidden="true" focusable="false" className="horizon" width="0" height="0">
      <defs>
        <linearGradient id="horizon-line" gradientUnits="userSpaceOnUse" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#7A2CBF" stopOpacity="0" />
          <stop offset=".18" stopColor="#C2367A" />
          <stop offset=".34" stopColor="#FF6A3D" />
          <stop offset=".5" stopColor="#FFF1C9" />
          <stop offset=".66" stopColor="#FF6A3D" />
          <stop offset=".82" stopColor="#C2367A" />
          <stop offset="1" stopColor="#7A2CBF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path className="horizon-halo" fill="none" stroke="url(#horizon-line)" strokeWidth="26" strokeOpacity=".55" />
      <path className="horizon-glow" fill="none" stroke="url(#horizon-line)" strokeWidth="8" strokeOpacity=".9" />
      <path fill="none" stroke="url(#horizon-line)" strokeWidth="2.2" />
    </svg>
  )
}

export default Horizon
