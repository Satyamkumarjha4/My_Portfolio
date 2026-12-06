import type React from "react"
import { LazyMotion, MotionConfig, domAnimation } from "framer-motion"

// framer-motion for the pages that animate (the project pages and the admin), so the home page's
// main bundle does without it. Components use the small `m` element; the animation features load
// here (strict makes a leftover `motion.*` an error instead of a silent size cost).
// reducedMotion="user": people who ask their OS for less motion get no movement (fades stay).
const MotionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <LazyMotion features={domAnimation} strict>
    <MotionConfig reducedMotion="user">{children}</MotionConfig>
  </LazyMotion>
)

export default MotionProvider
